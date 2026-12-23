"""Gera vários takes ElevenLabs (seeds) das cenas problemáticas, com o mesmo contexto
(previous/next_text) da narração; escolhe o melhor pela transcrição sem dica de vocabulário
e grava el_seed no scenes.json + copia o take para audio_el/. Retomável (reaproveita takes).
Uso: python eleven_takes.py id1,id2 [seeds=21,7,42,77]"""
import base64, difflib, json, re, shutil, subprocess, sys, unicodedata, urllib.request
from pathlib import Path
import numpy as np
from faster_whisper import WhisperModel

BASE = Path(__file__).parent
sys.path.insert(0, str(BASE))
import os
sys.path.insert(0, os.path.expanduser(r"~\.claude\skills\short-3d-narrado\scripts"))
import elevenlabs_tts as el  # noqa: E402
from eleven_narracao import SETTINGS, VOICE_ID, MODEL, hint  # noqa: E402

TAKES = BASE / "audio_el_takes"; TAKES.mkdir(exist_ok=True)
ids = sys.argv[1].split(",")
seeds = [int(x) for x in sys.argv[2].split(",")] if len(sys.argv) > 2 else [21, 7, 42, 77]
EQUIV = {"brown": "brawn", "ronda": "honda", "f1": "formula 1", "poleposition": "pole position"}


def norm(s):
    s = unicodedata.normalize("NFD", s.lower())
    s = "".join(c for c in s if unicodedata.category(c) != "Mn")
    out = []
    for w in re.findall(r"[a-z0-9]+", s):
        out.extend(EQUIV.get(w, w).split())
    return out


el.load_env_files(); key = el.require_api_key()
model = WhisperModel("small", device="cpu", compute_type="int8")
data = json.loads((BASE / "scenes.json").read_text(encoding="utf-8"))
sc_list = data["scenes"]
for i, sc in enumerate(sc_list):
    if sc["id"] not in ids:
        continue
    prev_t = sc_list[i - 1]["text"] if i else None
    next_t = sc_list[i + 1]["text"] if i + 1 < len(sc_list) else None
    best = None
    for sd in seeds:
        mp3 = TAKES / f"{sc['id']}__s{sd}.mp3"; js = mp3.with_suffix(".json")
        if not (mp3.exists() and js.exists()):
            body = {"text": hint(sc.get("el_text") or sc["text"]), "model_id": MODEL, "language_code": "pt",
                    "voice_settings": SETTINGS[sc["mood"]], "seed": sd}
            if prev_t: body["previous_text"] = hint(prev_t)
            if next_t: body["next_text"] = hint(next_t)
            d = el.post_json(f"https://api.elevenlabs.io/v1/text-to-speech/{VOICE_ID}/with-timestamps", body)
            mp3.write_bytes(base64.b64decode(d["audio_base64"]))
            js.write_text(json.dumps(el.alignment_to_words(d.get("alignment") or {}), ensure_ascii=False), encoding="utf-8")
        raw = subprocess.run(["ffmpeg", "-v", "error", "-i", str(mp3), "-ac", "1", "-ar", "16000", "-f", "s16le", "-"], capture_output=True).stdout
        a = np.frombuffer(raw, np.int16).astype(np.float32) / 32768
        segs, _ = model.transcribe(a, language="pt", beam_size=5, word_timestamps=True)
        ws = [w for s in segs for w in (s.words or [])]
        got = " ".join(w.word.strip() for w in ws)
        probs = [w.probability for w in ws] or [0]
        ratio = difflib.SequenceMatcher(None, norm(sc["text"]), norm(got)).ratio()
        score = 0.6 * ratio + 0.25 * float(np.mean(probs)) + 0.15 * float(np.mean(sorted(probs)[:2]))
        print(f"{sc['id']} s{sd}: {score:.3f} ({ratio:.2f}) | {got}", flush=True)
        if not best or score > best[0]:
            best = (score, sd, mp3)
    sc["el_seed"] = best[1]
    for ext in (".mp3", ".json"):
        shutil.copy2(best[2].with_suffix(ext), BASE / "audio_el" / f"{sc['id']}{ext}")
    (BASE / "scenes.json").write_text(json.dumps(data, ensure_ascii=False, indent=2), encoding="utf-8")
    print(f"== {sc['id']}: seed {best[1]}", flush=True)
