"""Gera no ElevenLabs (Fabio Souza = base da Voice1-Claudio) frases de referência com os
nomes/termos estrangeiros do vídeo pronunciados corretamente.
Cada frase vira um perfil de voz do clonador (wav 24 kHz + txt), para a Voice1-Claudio
copiar a pronúncia por contexto. Também salva cópia em pronuncias/ para ouvir."""
import json, shutil, subprocess, sys, urllib.request
from pathlib import Path

import os
sys.path.insert(0, os.path.expanduser(r"~\.claude\skills\short-3d-narrado\scripts"))
import elevenlabs_tts as el  # noqa: E402

BASE = Path(__file__).parent
OUT = BASE / "pronuncias"; OUT.mkdir(exist_ok=True)
VOZES = Path(r"D:\Cloude\clonador-de-voz\vozes")
VOICE_ID = "17ala2THZ6YghHimBcQ5"  # Fabio Souza

# mesmas configurações dos perfis oficiais (gerar_perfis_voice1_claudio.py)
SETTINGS = {
    "padrao":   {"stability": 0.38, "similarity_boost": 0.86, "style": 0.58, "use_speaker_boost": True},
    "surpresa": {"stability": 0.26, "similarity_boost": 0.85, "style": 0.82, "use_speaker_boost": True},
    "suspense": {"stability": 0.42, "similarity_boost": 0.86, "style": 0.52, "use_speaker_boost": True},
    "duvida":   {"stability": 0.32, "similarity_boost": 0.86, "style": 0.68, "use_speaker_boost": True},
    "intenso":  {"stability": 0.28, "similarity_boost": 0.85, "style": 0.80, "use_speaker_boost": True},
    "calmo":    {"stability": 0.48, "similarity_boost": 0.86, "style": 0.40, "use_speaker_boost": True},
    "epico":    {"stability": 0.38, "similarity_boost": 0.86, "style": 0.66, "use_speaker_boost": True},
}

REFS = json.loads((BASE / "eleven_refs.json").read_text(encoding="utf-8"))
only = set(sys.argv[1].split(",")) if len(sys.argv) > 1 else None

el.load_env_files()
key = el.require_api_key()
for name, r in REFS.items():
    if only and name not in only:
        continue
    url = f"https://api.elevenlabs.io/v1/text-to-speech/{VOICE_ID}"
    body = {"text": r.get("el_text", r["text"]), "model_id": "eleven_multilingual_v2", "language_code": "pt",
            "voice_settings": SETTINGS[r["mood"]]}
    req = urllib.request.Request(url, data=json.dumps(body).encode(), method="POST",
                                 headers={"xi-api-key": key, "Content-Type": "application/json", "Accept": "audio/mpeg"})
    mp3 = OUT / f"{name}.mp3"
    mp3.write_bytes(urllib.request.urlopen(req, timeout=90).read())
    wav = VOZES / f"{name}.wav"
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", str(mp3), "-ac", "1", "-ar", "24000",
                    "-af", "highpass=f=60,loudnorm=I=-18:TP=-2", str(wav)], check=True)
    (VOZES / f"{name}.txt").write_text(r["text"], encoding="utf-8")
    print("OK", name, flush=True)
