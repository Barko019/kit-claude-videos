"""Copia a ENTONAÇÃO e a PRONÚNCIA de uma narração de referência (ex.: ElevenLabs com outra voz, com tags de emoção)
para a voz local Voice1-Claudio, sem mudar o timbre do Claudio.

Como funciona:
1. Whisper alinha a referência (um arquivo com o roteiro inteiro) às cenas do scenes.json -> um trecho por cena.
2. Para cada cena, gera takes locais: moods (mood da cena + `alt_moods` da cena, ou padrao/intenso) x seeds.
3. Cada take é medido contra o trecho da referência:
   - melodia: curva de tom em semitons (normalizada pela mediana de cada voz) + intensidade, comparadas por DTW;
   - duração: |log(duração take / duração ref)|;
   - nomes: trecho de cada nome (palavras com maiúscula no meio da frase, ou a lista --nomes) por MFCC + DTW;
   - conteúdo: Whisper sem dica (take que troca palavra é descartado).
4. Ranking por soma de posições; grava os vencedores em <out>/escolhidos/<id>.mp3 e o relatório em <out>/ranking.json.

Uso:
  python copiar_entonacao.py --scenes scenes.json --ref audio_eleven.mp3 --out _entonacao [--seeds 21,7,42] [--nomes "Pérez,Sakhir,Russell"]
"""
import argparse, json, re, subprocess, sys, unicodedata, difflib
from pathlib import Path
import numpy as np
sys.path.insert(0, str(Path(__file__).parent))
from gabarito_pronuncia import load, mfcc, dtw  # noqa: E402
from faster_whisper import WhisperModel  # noqa: E402

VOICE_LOCAL = Path(__file__).with_name("voice1_claudio.py")
SR = 16000


def norm(s):
    s = unicodedata.normalize("NFD", s.lower()); s = "".join(c for c in s if unicodedata.category(c) != "Mn")
    return re.sub(r"[^a-z0-9]", "", s)


def words_of(model, x):
    seg, _ = model.transcribe(x, language="pt", beam_size=5, word_timestamps=True)
    return [(w.word.strip(), w.start, w.end) for sg in seg for w in (sg.words or [])]


def align(tokens, heard):
    """tempo (início, fim) de cada token do roteiro, interpolando os que o Whisper não casou."""
    A = [norm(t) for t in tokens]; B = [norm(w[0]) for w in heard]
    st = [None] * len(tokens); en = [None] * len(tokens)
    for b in difflib.SequenceMatcher(None, A, B, autojunk=False).get_matching_blocks():
        for k in range(b.size): st[b.a + k], en[b.a + k] = heard[b.b + k][1], heard[b.b + k][2]
    known = [j for j in range(len(tokens)) if st[j] is not None]
    if not known: return None
    for j in range(len(tokens)):
        if st[j] is None:
            p = max([k for k in known if k < j], default=None); n = min([k for k in known if k > j], default=None)
            if p is None: st[j] = max(0.0, st[n] - 0.3 * (n - j)); en[j] = st[j] + 0.25
            elif n is None: st[j] = en[p] + 0.3 * (j - p - 1); en[j] = st[j] + 0.3
            else: st[j] = en[p] + (st[n] - en[p]) * (j - p - 1 + 0.5) / (n - p); en[j] = min(st[n], st[j] + 0.35)
    return list(zip(st, en))


def prosody(x):
    """tom (semitons, z por voz) + intensidade (dB, z) a cada 20 ms."""
    n, h = 640, 320
    fr = np.stack([x[i:i + n] for i in range(0, max(1, len(x) - n), h)]) if len(x) > n else x[None, :n]
    e = 10 * np.log10((fr ** 2).mean(1) + 1e-9)
    f0 = np.zeros(len(fr))
    lo, hi = SR // 300, SR // 70
    for i, f in enumerate(fr):
        f = f - f.mean()
        if e[i] < e.max() - 35: continue
        ac = np.correlate(f, f, "full")[n - 1:]
        if ac[0] <= 0: continue
        ac = ac / ac[0]; k = lo + int(np.argmax(ac[lo:hi]))
        if ac[k] > 0.45: f0[i] = SR / k
    v = f0 > 0
    if v.sum() < 3: st = np.zeros(len(f0))
    else:
        st = np.where(v, 12 * np.log2(np.where(v, f0, 1) / np.median(f0[v])), np.nan)
        idx = np.arange(len(st)); st = np.interp(idx, idx[v], st[v])
        st = (st - st.mean()) / (st.std() + 1e-6)
    ez = (e - e.mean()) / (e.std() + 1e-6)
    return np.stack([st, ez], 1)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--scenes", required=True); ap.add_argument("--ref", required=True); ap.add_argument("--out", default="_entonacao")
    ap.add_argument("--seeds", default="21,7,42"); ap.add_argument("--nomes", default=None)
    ap.add_argument("--min-conteudo", type=float, default=0.8)
    a = ap.parse_args()
    out = Path(a.out); (out / "takes").mkdir(parents=True, exist_ok=True); (out / "escolhidos").mkdir(exist_ok=True)
    scenes = json.load(open(a.scenes, encoding="utf-8"))["scenes"]
    wm = WhisperModel("small", device="cpu", compute_type="int8")
    ref = load(a.ref)
    # 1. alinhar a referência inteira ao roteiro inteiro
    toks = [(i, t) for i, s in enumerate(scenes) for t in s["text"].split()]
    tt = align([t for _, t in toks], words_of(wm, ref))
    seg = {}
    for i, s in enumerate(scenes):
        js = [k for k, (si, _) in enumerate(toks) if si == i]
        seg[s["id"]] = (max(0, tt[js[0]][0] - 0.05), tt[js[-1]][1] + 0.08, [tt[k] for k in js])
    nomes = set(norm(n) for n in a.nomes.split(",")) if a.nomes else None
    seeds = [int(x) for x in a.seeds.split(",")]
    report = {}
    for s in scenes:
        sid, text = s["id"], s["text"]; tok = text.split()
        r0, r1, rtimes = seg[sid]; rx = ref[int(r0 * SR):int(r1 * SR)]; rp = prosody(rx)
        name_idx = [j for j, t in enumerate(tok) if (norm(t) in nomes if nomes else (j > 0 and t[:1].isupper() and not tok[j - 1].endswith(('.', '?', '!', ':'))))]
        rnames = {j: mfcc(ref[int((rtimes[j][0] - 0.03) * SR):int((rtimes[j][1] + 0.05) * SR)]) for j in name_idx}
        moods = [s.get("mood", "padrao")] + [m for m in s.get("alt_moods", ["padrao", "intenso"]) if m != s.get("mood")]
        cands = []
        for mood in moods[:3]:
            for sd in seeds:
                f = out / "takes" / f"{sid}_{mood}_s{sd}.mp3"
                if not f.exists():
                    cmd = [sys.executable, str(VOICE_LOCAL), "--text", s.get("tts_text", text), "--mood", mood, "--seed", str(sd), "--lead-in", "0.05", "--tail-out", "0.1", "--out", str(f)]
                    subprocess.run(cmd, capture_output=True)
                if not f.exists(): continue
                x = load(f); heard = words_of(wm, x)
                ratio = difflib.SequenceMatcher(None, [norm(t) for t in tok], [norm(w[0]) for w in heard]).ratio()
                ct = align(tok, heard) if heard else None
                d_pros = dtw(rp, prosody(x)) if len(x) > 1000 else 9e9
                d_dur = abs(np.log((len(x) / SR) / max(0.1, r1 - r0)))
                d_nome = 0.0
                if ct and rnames:
                    d_nome = float(np.mean([dtw(rnames[j], mfcc(x[int(max(0, ct[j][0] - 0.03) * SR):int((ct[j][1] + 0.05) * SR)])) for j in rnames]))
                cands.append({"arquivo": f.name, "mood": mood, "seed": sd, "conteudo": round(ratio, 3), "melodia": round(float(d_pros), 3),
                              "duracao": round(float(d_dur), 3), "nomes": round(d_nome, 3), "ouvido": " ".join(w[0] for w in heard)})
                print(f"{sid} {mood:9s} s{sd:<3d} conteudo {ratio:.2f} melodia {d_pros:.3f} dur {d_dur:.2f} nomes {d_nome:.3f}", flush=True)
        ok = [c for c in cands if c["conteudo"] >= a.min_conteudo] or cands
        for key in ("melodia", "duracao", "nomes"):
            for r, c in enumerate(sorted(ok, key=lambda c: c[key])): c["r_" + key] = r
        for r, c in enumerate(sorted(ok, key=lambda c: -c["conteudo"])): c["r_conteudo"] = r
        for c in ok: c["pontos"] = c["r_melodia"] * 1.0 + c["r_duracao"] * 0.7 + c["r_nomes"] * (1.0 if rnames else 0) + c["r_conteudo"] * 0.8
        best = min(ok, key=lambda c: c["pontos"])
        (out / "escolhidos" / f"{sid}.mp3").write_bytes((out / "takes" / best["arquivo"]).read_bytes())
        report[sid] = {"ref": [round(r0, 2), round(r1, 2)], "melhor": best, "candidatos": sorted(ok, key=lambda c: c["pontos"])}
        print(f"==> {sid}: {best['arquivo']}  ({best['ouvido']})", flush=True)
    json.dump(report, open(out / "ranking.json", "w", encoding="utf-8"), ensure_ascii=False, indent=1)


if __name__ == "__main__":
    main()
