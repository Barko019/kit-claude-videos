"""Cola clipes (ex.: gerados no Muse/meta.ai) com transições Cinetic v3.

Uso:
  python montar_muse.py saida.mp4 clipe1.mp4 clipe2.mp4 ... [opções]

Opções:
  --transicao auto|coarse|split|bands|mix|corte   (auto alterna coarse/split/bands)
  --dur 0.5          duração de cada transição em segundos
  --w 1080 --h 1920  tamanho final (padrão vertical 9:16; use --w 1920 --h 1080 p/ 16:9)
  --fps 30
  --scale 0.5        prévia proxy (metade do tamanho, encode rápido)
  --musica trilha.mp3 --vol-musica 0.18   trilha por baixo (abaixa sozinha)
  --corta "0:0.3-4.5,2:0-3"  aproveitar só um trecho de um clipe (índice:início-fim, em s)

As transições vêm do fx.py da skill cinetic-studio (coarse_cut, split, bands).
"""
import argparse
import os
import subprocess
import sys
import tempfile
from pathlib import Path

import cv2 as cv
import numpy as np

AQUI = Path(__file__).resolve()
for cand in (os.environ.get("CINETIC_SCRIPTS"),
             AQUI.parents[2] / "cinetic-studio" / "scripts",
             Path.home() / ".claude" / "skills" / "cinetic-studio" / "scripts"):
    if cand and (Path(cand) / "fx.py").exists():
        sys.path.insert(0, str(cand))
        break
import fx  # noqa: E402


def ler_clipe(caminho, w, h, fps, ini=None, fim=None):
    """Lê o clipe, reamostra para fps fixo e ajusta para WxH (cobrir + cortar)."""
    cap = cv.VideoCapture(str(caminho))
    if not cap.isOpened():
        raise SystemExit(f"Não abriu: {caminho}")
    src_fps = cap.get(cv.CAP_PROP_FPS) or fps
    quadros = []
    while True:
        ok, f = cap.read()
        if not ok:
            break
        quadros.append(f)
    cap.release()
    if not quadros:
        raise SystemExit(f"Clipe vazio: {caminho}")
    dur = len(quadros) / src_fps
    ini = max(0.0, ini or 0.0)
    fim = min(dur, fim if fim is not None else dur)
    n = max(1, round((fim - ini) * fps))
    saida = []
    for i in range(n):
        j = min(len(quadros) - 1, int((ini + i / fps) * src_fps))
        f = quadros[j]
        fh, fw = f.shape[:2]
        s = max(w / fw, h / fh)
        f = cv.resize(f, (round(fw * s), round(fh * s)), interpolation=cv.INTER_AREA if s < 1 else cv.INTER_CUBIC)
        y, x = (f.shape[0] - h) // 2, (f.shape[1] - w) // 2
        saida.append(np.ascontiguousarray(cv.cvtColor(f[y:y + h, x:x + w], cv.COLOR_BGR2RGB)))
    return saida, ini, fim


def transicao(nome, a, b, t, k):
    h, w = a.shape[:2]
    if nome == "auto":
        nome = ("coarse", "split", "bands")[k % 3]
    if nome == "coarse":
        return fx.coarse_cut(a, b, t, cell=48, origin=(w // 2, h // 2))
    if nome == "split":
        return fx.split(a, b, t, axis="y" if w >= h else "x")
    if nome == "bands":
        n = 6
        cortes = [round(h * i / n) for i in range(1, n)]
        return fx.bands(a, b, t, cuts=cortes, axis="x", direction=[1, -1] * 3, blur=40)
    if nome == "mix":
        return cv.addWeighted(a, 1 - t, b, t, 0)
    return b if t >= .5 else a


def tem_audio(caminho):
    r = subprocess.run(["ffprobe", "-v", "error", "-select_streams", "a", "-show_entries",
                        "stream=index", "-of", "csv=p=0", str(caminho)], capture_output=True, text=True)
    return bool(r.stdout.strip())


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("saida")
    ap.add_argument("clipes", nargs="+")
    ap.add_argument("--transicao", default="auto")
    ap.add_argument("--dur", type=float, default=.5)
    ap.add_argument("--w", type=int, default=1080)
    ap.add_argument("--h", type=int, default=1920)
    ap.add_argument("--fps", type=int, default=30)
    ap.add_argument("--scale", type=float, default=1.0)
    ap.add_argument("--musica")
    ap.add_argument("--vol-musica", type=float, default=.18)
    ap.add_argument("--corta", default="")
    a = ap.parse_args()

    w = round(a.w * a.scale / 2) * 2
    h = round(a.h * a.scale / 2) * 2
    cortes = {}
    for item in filter(None, a.corta.split(",")):
        i, faixa = item.split(":")
        ini, fim = faixa.split("-")
        cortes[int(i)] = (float(ini), float(fim))

    clipes = []
    for i, c in enumerate(a.clipes):
        ini, fim = cortes.get(i, (None, None))
        q, ini, fim = ler_clipe(c, w, h, a.fps, ini, fim)
        clipes.append((c, q, ini, fim))
        print(f"[{i}] {Path(c).name}: {len(q)} quadros ({fim - ini:.2f} s)")

    nt = 0 if a.transicao == "corte" else max(1, round(a.dur * a.fps))
    for c, q, _, _ in clipes:
        if nt and len(q) < 2 * nt + 1:
            raise SystemExit(f"Clipe curto demais para transição de {a.dur}s: {c}")

    tmp = Path(tempfile.mkdtemp(prefix="montar_muse_"))
    video = tmp / "video.mp4"
    preset, crf = ("ultrafast", "28") if a.scale < 1 else ("medium", "18")
    enc = subprocess.Popen(["ffmpeg", "-y", "-loglevel", "error", "-f", "rawvideo", "-pix_fmt", "rgb24",
                            "-s", f"{w}x{h}", "-r", str(a.fps), "-i", "-", "-c:v", "libx264", "-preset", preset,
                            "-crf", crf, "-pix_fmt", "yuv420p", str(video)], stdin=subprocess.PIPE)
    total = 0
    for k, (_, q, _, _) in enumerate(clipes):
        inicio = nt if k > 0 else 0
        fim = len(q) - nt if k < len(clipes) - 1 else len(q)
        for f in q[inicio:fim]:
            enc.stdin.write(f.tobytes()); total += 1
        if k < len(clipes) - 1 and nt:
            prox = clipes[k + 1][1]
            for i in range(nt):
                t = (i + .5) / nt
                enc.stdin.write(transicao(a.transicao, q[fim + i], prox[i], t, k).tobytes()); total += 1
    enc.stdin.close(); enc.wait()
    dur_total = total / a.fps

    # Áudio: cada clipe vira um WAV do tamanho exato; emenda com crossfade igual à transição.
    wavs = []
    for i, (c, q, ini, fim) in enumerate(clipes):
        wv = tmp / f"a{i}.wav"
        d = len(q) / a.fps
        if tem_audio(c):
            cmd = ["ffmpeg", "-y", "-loglevel", "error", "-ss", f"{ini}", "-t", f"{d}", "-i", c,
                   "-vn", "-ac", "2", "-ar", "48000", "-af", f"apad,atrim=0:{d}", str(wv)]
        else:
            cmd = ["ffmpeg", "-y", "-loglevel", "error", "-f", "lavfi", "-i",
                   "anullsrc=r=48000:cl=stereo", "-t", f"{d}", str(wv)]
        subprocess.run(cmd, check=True)
        wavs.append(wv)
    entradas, filtro, ultimo = [], [], "0:a"
    for wv in wavs:
        entradas += ["-i", str(wv)]
    od = nt / a.fps if nt else 0
    for i in range(1, len(wavs)):
        rot = f"x{i}"
        if od:
            filtro.append(f"[{ultimo}][{i}:a]acrossfade=d={od:.4f}:c1=tri:c2=tri[{rot}]")
        else:
            filtro.append(f"[{ultimo}][{i}:a]concat=n=2:v=0:a=1[{rot}]")
        ultimo = rot
    if a.musica:
        mi = len(wavs)
        entradas += ["-stream_loop", "-1", "-i", a.musica]
        filtro.append(f"[{mi}:a]atrim=0:{dur_total:.3f},volume={a.vol_musica},"
                      f"afade=t=out:st={max(0, dur_total - 1.5):.3f}:d=1.5[m]")
        filtro.append(f"[{ultimo}][m]amix=inputs=2:duration=first:normalize=0[mx]")
        ultimo = "mx"
    filtro.append(f"[{ultimo}]loudnorm=I=-14:TP=-1.5:LRA=11,atrim=0:{dur_total:.3f}[aout]")
    audio = tmp / "audio.wav"
    subprocess.run(["ffmpeg", "-y", "-loglevel", "error", *entradas, "-filter_complex", ";".join(filtro),
                    "-map", "[aout]", "-ar", "48000", str(audio)], check=True)

    subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", str(video), "-i", str(audio),
                    "-c:v", "copy", "-c:a", "aac", "-b:a", "192k", "-shortest", a.saida], check=True)
    for f in tmp.iterdir():
        f.unlink()
    tmp.rmdir()
    print(f"pronto: {a.saida} ({w}x{h}, {a.fps} fps, {dur_total:.2f} s)")


if __name__ == "__main__":
    main()
