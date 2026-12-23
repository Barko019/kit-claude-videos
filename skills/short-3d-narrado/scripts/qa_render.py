"""QA final de um Short renderizado (só FFmpeg + numpy, sem Node).

Mede o que dá para medir antes de entregar:
  - abertura: algo se mexe nos primeiros 2 s após a capa; primeiro som antes de 1 s;
  - trechos parados (> --max-still s sem nada mudar, comparando por blocos);
  - movimento que "morre" (uma região se mexe e congela enquanto o resto segue) -> aviso simples;
  - quadros pretos >= 0.5 s no meio;
  - loudness integrado (-14 LUFS alvo) e true peak (<= -1 dBTP);
  - duração, resolução e fps.

Uso:
  python qa_render.py VIDEO.mp4 [--cover 2.0] [--max-still 3.0] [--json]
Sai com código 1 se houver ERRO (sem áudio, preto no meio, peak > 0 dBTP).
Adaptado das checagens de qc.py do agent-video-toolkit (digitalsamba, MIT).
"""
import argparse, json, re, subprocess, sys
import numpy as np

W, H, FPS = 72, 128, 6  # amostra pequena: 6 quadros/s em 72x128 cinza


def run(cmd, binary=False):
    p = subprocess.run(cmd, capture_output=True)
    return p.stdout if binary else p.stdout.decode("utf-8", "replace"), p.stderr.decode("utf-8", "replace")


def probe(path):
    out, _ = run(["ffprobe", "-v", "error", "-show_entries",
                  "stream=codec_type,width,height,r_frame_rate:format=duration", "-of", "json", path])
    j = json.loads(out)
    v = next((s for s in j["streams"] if s["codec_type"] == "video"), None)
    a = next((s for s in j["streams"] if s["codec_type"] == "audio"), None)
    num, den = (v["r_frame_rate"].split("/") + ["1"])[:2]
    return {"duration": float(j["format"]["duration"]), "width": v["width"], "height": v["height"],
            "fps": round(float(num) / float(den), 3), "has_audio": a is not None}


def frames(path):
    raw, _ = run(["ffmpeg", "-v", "error", "-i", path, "-vf", f"fps={FPS},scale={W}:{H},format=gray",
                  "-f", "rawvideo", "-"], binary=True)
    return np.frombuffer(raw, np.uint8).reshape(-1, H, W).astype(np.float32)


def tile_change(f):
    """Mudança máxima por bloco (4x6 blocos) entre quadros consecutivos."""
    d = np.abs(np.diff(f, axis=0))  # (n-1, H, W)
    th, tw = H // 6, W // 4
    t = d[:, :th * 6, :tw * 4].reshape(len(d), 6, th, 4, tw).mean(axis=(2, 4))  # (n-1, 6, 4)
    return t


def runs(mask, min_len):
    out, start = [], None
    for i, m in enumerate(list(mask) + [False]):
        if m and start is None:
            start = i
        elif not m and start is not None:
            if i - start >= min_len:
                out.append((start, i))
            start = None
    return out


def loudness(path):
    _, err = run(["ffmpeg", "-hide_banner", "-i", path, "-af", "loudnorm=I=-14:TP=-1:print_format=json",
                  "-f", "null", "-"])
    m = re.search(r"\{[^{}]*\"input_i\"[^{}]*\}", err, re.S)
    if not m:
        return None
    j = json.loads(m.group(0))
    return {"lufs": float(j["input_i"]), "true_peak": float(j["input_tp"]), "lra": float(j["input_lra"])}


def first_sound(path, limit=5.0):
    _, err = run(["ffmpeg", "-hide_banner", "-t", str(limit), "-i", path, "-af",
                  "silencedetect=noise=-40dB:d=0.05", "-f", "null", "-"])
    starts = [float(x) for x in re.findall(r"silence_start: ([\d.]+)", err)]
    ends = [float(x) for x in re.findall(r"silence_end: ([\d.]+)", err)]
    if starts and starts[0] <= 0.02:
        return ends[0] if ends else limit
    return 0.0


def black_gaps(path, dur):
    _, err = run(["ffmpeg", "-hide_banner", "-i", path, "-vf", "blackdetect=d=0.5:pix_th=0.08", "-an", "-f", "null", "-"])
    gaps = [(float(a), float(b)) for a, b in re.findall(r"black_start:([\d.]+) black_end:([\d.]+)", err)]
    return [g for g in gaps if g[0] > 0.3 and g[1] < dur - 0.3]


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("video")
    ap.add_argument("--cover", type=float, default=2.0, help="segundos de capa estática no início (ignorada)")
    ap.add_argument("--max-still", type=float, default=3.0)
    ap.add_argument("--json", action="store_true")
    a = ap.parse_args()

    info = probe(a.video)
    rep = {"info": info, "errors": [], "warnings": [], "ok": []}
    E, Wn, O = rep["errors"].append, rep["warnings"].append, rep["ok"].append

    # --- picture
    f = frames(a.video)
    tc = tile_change(f)
    moving = tc.max(axis=(1, 2)) > 1.2          # algum bloco mudou
    c0 = int(a.cover * FPS)
    first2 = moving[c0:c0 + 2 * FPS]
    if len(first2) and not first2.any():
        Wn(f"abertura: nada se mexe nos 2 s após a capa ({a.cover:.1f}s)")
    else:
        O("abertura: há movimento logo após a capa")
    stills = [(s / FPS, e / FPS) for s, e in runs(~moving, int(a.max_still * FPS))
              if s >= c0 and e / FPS < info["duration"] - 3.0]
    for s, e in stills:
        Wn(f"trecho parado {s:.1f}-{e:.1f}s ({e - s:.1f}s sem nada mudar) -> dar uma próxima ação")
    if not stills:
        O(f"sem trechos parados > {a.max_still:.0f}s")
    # região que se mexia e congelou enquanto o resto segue
    per_tile = tc > 1.2
    frozen = []
    for r in range(per_tile.shape[1]):
        for c in range(per_tile.shape[2]):
            m = per_tile[:, r, c]
            for s, e in runs(~m, 2 * FPS):
                if s >= 3 * FPS and m[s - 3 * FPS:s].all() and moving[s:e].mean() > 0.9:
                    frozen.append(round(s / FPS, 1))
    if frozen:
        ts = sorted(set(frozen))
        rep["info"] = f"regiões que param enquanto o resto segue (conferir no quadro; céu/HUD é normal): {ts[:12]}"

    for s, e in black_gaps(a.video, info["duration"]):
        E(f"preto no meio do vídeo {s:.2f}-{e:.2f}s")

    # --- sound
    if not info["has_audio"]:
        E("sem trilha de áudio")
    else:
        fs = first_sound(a.video)
        (Wn if fs > 1.0 else O)(f"primeiro som em {fs:.2f}s" + (" (> 1 s)" if fs > 1.0 else ""))
        L = loudness(a.video)
        if L:
            rep["loudness"] = L
            if abs(L["lufs"] + 14) > 1.0:
                Wn(f"loudness {L['lufs']:.1f} LUFS (alvo -14 ±1)")
            else:
                O(f"loudness {L['lufs']:.1f} LUFS")
            if L["true_peak"] > 0:
                E(f"true peak {L['true_peak']:.1f} dBTP (clipando)")
            elif L["true_peak"] > -1:
                Wn(f"true peak {L['true_peak']:.1f} dBTP (alvo <= -1)")

    if (info["width"], info["height"]) != (1080, 1920):
        Wn(f"resolução {info['width']}x{info['height']} (Short final = 1080x1920)")
    if info["duration"] > 180:
        Wn(f"duração {info['duration']:.1f}s passa de 3 min (não conta como Short)")

    if a.json:
        print(json.dumps(rep, ensure_ascii=False, indent=1))
    else:
        i = info
        print(f"{a.video}\n  {i['width']}x{i['height']} {i['fps']}fps {i['duration']:.1f}s")
        for k, tag in (("errors", "ERRO "), ("warnings", "AVISO"), ("ok", "ok   ")):
            for m in rep[k]:
                print(f"  {tag} {m}")
        if rep.get("info"):
            print(f"  info  {rep['info']}")
    sys.exit(1 if rep["errors"] else 0)


if __name__ == "__main__":
    main()
