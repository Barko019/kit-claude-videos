"""Ensina a pronúncia de um nome à voz local usando uma voz GRÁTIS do ElevenLabs só como gabarito.

1. Uma voz pronta do ElevenLabs (padrão: Thiago, brasileira; funciona no plano grátis) fala a frase com o nome.
   O recorte do nome sai do alinhamento por caractere da própria API.
2. A voz local (Voice1-Claudio) gera a mesma frase com várias grafias x seeds.
3. Cada take é comparado com o gabarito no trecho do nome (MFCC + DTW). Menor distância = mais parecido.
O timbre do Claudio não muda: o gabarito só serve de régua.

O nome precisa ser a ÚLTIMA palavra da frase.
Uso:
  python gabarito_pronuncia.py --frase "acerta a roda do {N}." --nome Kvyat \
      --grafias "Kvyat,Kviát,Kvi-át,Cviát" --seeds 21,7,42,5 --mood intenso --out pasta
Opções: --gabarito-grafia (como mandar o nome ao ElevenLabs; padrão = o próprio nome),
        --voz-gabarito ID (padrão Thiago ELBrtmIkk40wCZ5YnlwM), --lang-check en (Whisper extra no idioma do nome).
"""
import argparse, base64, json, subprocess, sys
from pathlib import Path
import numpy as np
from scipy.fft import dct

import os
sys.path.insert(0, os.path.expanduser(r"~\.claude\skills\short-3d-narrado\scripts"))
import elevenlabs_tts as el  # noqa: E402
from faster_whisper import WhisperModel  # noqa: E402

VOICE_LOCAL = Path(__file__).with_name("voice1_claudio.py")
SR = 16000


def load(f, t0=None, t1=None):
    cmd = ["ffmpeg", "-v", "error"] + (["-ss", f"{t0:.3f}", "-to", f"{t1:.3f}"] if t0 is not None else []) + ["-i", str(f), "-ac", "1", "-ar", str(SR), "-f", "f32le", "-"]
    return np.frombuffer(subprocess.run(cmd, capture_output=True).stdout, np.float32)


def mfcc(x):
    x = np.append(x[0], x[1:] - 0.97 * x[:-1]); n, h = 400, 160
    fr = np.stack([x[i:i + n] * np.hamming(n) for i in range(0, len(x) - n, h)])
    ps = np.abs(np.fft.rfft(fr, 512)) ** 2 / 512
    mel = lambda f: 2595 * np.log10(1 + f / 700); imel = lambda m: 700 * (10 ** (m / 2595) - 1)
    pts = imel(np.linspace(mel(60), mel(7600), 42)); bins = np.floor(513 * pts / SR).astype(int)
    fb = np.zeros((40, 257))
    for m in range(1, 41):
        a, b, c = bins[m - 1], bins[m], bins[m + 1]
        fb[m - 1, a:b] = (np.arange(a, b) - a) / max(1, b - a); fb[m - 1, b:c] = (c - np.arange(b, c)) / max(1, c - b)
    c = dct(np.log(ps @ fb.T + 1e-10), norm="ortho")[:, 1:13]
    return (c - c.mean(0)) / (c.std(0) + 1e-6)


def dtw(a, b):
    D = np.full((len(a) + 1, len(b) + 1), np.inf); D[0, 0] = 0
    C = np.sqrt(((a[:, None] - b[None]) ** 2).sum(-1))
    for i in range(1, len(a) + 1):
        for j in range(1, len(b) + 1):
            D[i, j] = C[i - 1, j - 1] + min(D[i - 1, j], D[i, j - 1], D[i - 1, j - 1])
    return D[-1, -1] / (len(a) + len(b))


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--frase", required=True); ap.add_argument("--nome", required=True)
    ap.add_argument("--grafias", required=True); ap.add_argument("--seeds", default="21,7,42,5")
    ap.add_argument("--mood", default="padrao"); ap.add_argument("--out", default="gabarito")
    ap.add_argument("--gabarito-grafia", default=None); ap.add_argument("--voz-gabarito", default="ELBrtmIkk40wCZ5YnlwM")
    ap.add_argument("--lang-check", default=None)
    ap.add_argument("--ref-wavs", default=None, help="glob de recortes reais do nome (ex.: narração brasileira do YouTube); dispensa o ElevenLabs")
    a = ap.parse_args()
    out = Path(a.out); out.mkdir(parents=True, exist_ok=True)
    el.load_env_files()
    wm = WhisperModel("small", device="cpu", compute_type="int8")

    refs = None
    if a.ref_wavs:  # gabarito por recortes reais: distância média a todos
        import glob as _g
        refs = [mfcc(load(f)) for f in sorted(_g.glob(a.ref_wavs))]
        print(f"gabarito: {len(refs)} recortes reais", flush=True)
    # 1. gabarito (voz grátis) + recorte do nome pelo alinhamento por caractere
    gtxt = a.frase.replace("{N}", a.gabarito_grafia or a.nome)
    gf = out / "gabarito.mp3"; gj = out / "gabarito.json"
    if refs is None and not gf.exists():
        d = el.post_json(f"https://api.elevenlabs.io/v1/text-to-speech/{a.voz_gabarito}/with-timestamps",
                         {"text": gtxt, "model_id": "eleven_multilingual_v2", "language_code": "pt", "seed": 21,
                          "voice_settings": {"stability": 0.45, "similarity_boost": 0.8, "style": 0.3, "use_speaker_boost": True}})
        gf.write_bytes(base64.b64decode(d["audio_base64"])); gj.write_text(json.dumps(d["alignment"]), encoding="utf-8")
    if refs is None:
        al = json.loads(gj.read_text(encoding="utf-8"))
        name = a.gabarito_grafia or a.nome; i0 = gtxt.rfind(name); i1 = i0 + len(name) - 1
        g0, g1 = al["character_start_times_seconds"][i0], al["character_end_times_seconds"][i1]
        refs = [mfcc(load(gf, max(0, g0 - 0.03), g1 + 0.05))]
        s, _ = wm.transcribe(load(gf), language="pt", beam_size=5)
        print(f"gabarito [{gtxt}] nome {g0:.2f}-{g1:.2f}s | Whisper pt: " + " ".join(x.text.strip() for x in s), flush=True)

    # 2-3. takes locais e distância ao gabarito
    res = []
    for gi, g in enumerate([x.strip() for x in a.grafias.split(",")]):
        for sd in [int(x) for x in a.seeds.split(",")]:
            f = out / f"local_g{gi}_s{sd}.mp3"
            txt = a.frase.replace("{N}", g)
            if not f.exists():
                subprocess.run([sys.executable, str(VOICE_LOCAL), "--text", txt, "--mood", a.mood, "--raw-text", "--seed", str(sd), "--out", str(f)], capture_output=True)
            x = load(f)
            seg, _ = wm.transcribe(x, language="pt", beam_size=5, word_timestamps=True)
            ws = [w for sg in seg for w in (sg.words or [])]
            if not ws: continue
            heard = " ".join(w.word.strip() for w in ws)
            t0, t1 = ws[-1].start, ws[-1].end
            cand = mfcc(load(f, max(0, t0 - 0.03), t1 + 0.05)); dist = sum(dtw(r, cand) for r in refs) / len(refs)
            extra = ""
            if a.lang_check:
                s2, _ = wm.transcribe(x, language=a.lang_check, beam_size=5); extra = " | " + a.lang_check + ": " + " ".join(z.text.strip() for z in s2)
            res.append((dist, g, sd, heard + extra, f.name))
            print(f"  {dist:6.3f}  [{g}] seed {sd}: {heard}{extra}", flush=True)
    print("\nRANKING (menor = mais parecido com o gabarito):")
    for dist, g, sd, heard, fn in sorted(res)[:8]:
        print(f"{dist:6.3f}  grafia '{g}' seed {sd}  ->  {heard}   ({fn})")
    best = min(res)
    (out / "melhor.json").write_text(json.dumps({"nome": a.nome, "grafia": best[1], "seed": best[2], "dist": round(best[0], 3), "arquivo": best[4]}, ensure_ascii=False), encoding="utf-8")


if __name__ == "__main__":
    main()
