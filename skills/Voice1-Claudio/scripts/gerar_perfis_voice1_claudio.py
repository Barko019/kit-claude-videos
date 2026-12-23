#!/usr/bin/env python3
"""Gera 7 perfis vocais limpos de estúdio da Voice1-Claudio via ElevenLabs (Fabio Souza),
cobrindo todo o espectro emocional para qualquer roteiro de vídeo (curto ou longo):

  - Voice1-Claudio_padrao.wav   (narração principal dinâmica e articulada)
  - Voice1-Claudio_surpresa.wav (choque, espanto, virada inesperada)
  - Voice1-Claudio_suspense.wav (mistério, bastidores, tensão crescente)
  - Voice1-Claudio_duvida.wav   (perguntas retóricas, polêmica, questionamento)
  - Voice1-Claudio_intenso.wav  (clímax de ação, urgência, adrenalina)
  - Voice1-Claudio_calmo.wav    (explicação técnica, contexto e didática)
  - Voice1-Claudio_epico.wav    (fechamento marcante, legado e homenagem)
"""
from __future__ import annotations

import json
import os
import shutil
import subprocess
import sys
import tempfile
import urllib.request
import wave
from pathlib import Path

import numpy as np

SKILL_DIR = Path(__file__).resolve().parent.parent
SKILL_ASSETS = SKILL_DIR / "assets"
CLONER_VOZES = Path(os.environ.get("CLONADOR_DIR", r"D:\Cloude\clonador-de-voz")) / "vozes"
CLONER_URL = os.environ.get("CLONADOR_URL", "http://127.0.0.1:8770").rstrip("/")
VOICE_ID = os.environ.get("ELEVENLABS_VOICE_ID", "17ala2THZ6YghHimBcQ5")  # Fabio Souza

sys.path.insert(0, os.path.expanduser(r"~\.claude\skills\short-3d-narrado\scripts"))
import elevenlabs_tts as el  # noqa: E402

PROFILES = [
    {
        "name": "Voice1-Claudio_padrao",
        "text": (
            "Na Fórmula Um, cada detalhe conta! Um ajuste mínimo na asa, uma troca de pneus no momento exato, "
            "e o resultado de um campeonato inteiro muda diante dos nossos olhos."
        ),
        "settings": {"stability": 0.38, "similarity_boost": 0.86, "style": 0.58, "use_speaker_boost": True},
    },
    {
        "name": "Voice1-Claudio_surpresa",
        "text": (
            "Espera aí! Não dá pra acreditar no que acabou de acontecer! "
            "Ninguém no paddock imaginava uma reviravolta tão absurda, e em poucos segundos o impossível virou realidade!"
        ),
        "settings": {"stability": 0.26, "similarity_boost": 0.85, "style": 0.82, "use_speaker_boost": True},
    },
    {
        "name": "Voice1-Claudio_suspense",
        "text": (
            "Mas havia algo estranho nos bastidores... Ninguém falava abertamente sobre aquilo. "
            "Enquanto as câmeras apontavam para a pista, um segredo silencioso estava prestes a explodir."
        ),
        "settings": {"stability": 0.42, "similarity_boost": 0.86, "style": 0.52, "use_speaker_boost": True},
    },
    {
        "name": "Voice1-Claudio_duvida",
        "text": (
            "Mas será que foi mesmo só um erro de pilotagem? Por que ninguém questionou aquela decisão na hora? "
            "Quando você olha os dados de perto, uma pergunta inevitável começa a surgir."
        ),
        "settings": {"stability": 0.32, "similarity_boost": 0.86, "style": 0.68, "use_speaker_boost": True},
    },
    {
        "name": "Voice1-Claudio_intenso",
        "text": (
            "Atenção! O carro escapou na última curva, o motor está no limite e a torcida inteira prende a respiração! "
            "É agora ou nunca: cada milésimo decide quem cruza a linha em primeiro!"
        ),
        "settings": {"stability": 0.28, "similarity_boost": 0.85, "style": 0.80, "use_speaker_boost": True},
    },
    {
        "name": "Voice1-Claudio_calmo",
        "text": (
            "Para entender como tudo começou, precisamos voltar um pouco no tempo. "
            "Naquela época, os regulamentos eram simples, os engenheiros testavam ideias ousadas e cada corrida era um laboratório aberto."
        ),
        "settings": {"stability": 0.48, "similarity_boost": 0.86, "style": 0.40, "use_speaker_boost": True},
    },
    {
        "name": "Voice1-Claudio_epico",
        "text": (
            "Décadas depois, o nome dele ainda ecoa em todos os circuitos do planeta. "
            "Mais do que troféus e números impressionantes, ele deixou uma marca eterna na história do esporte."
        ),
        "settings": {"stability": 0.38, "similarity_boost": 0.86, "style": 0.66, "use_speaker_boost": True},
    },
]


def normalize_studio_wav_24k(src_mp3: Path, dst_wav: Path) -> float:
    """Converte MP3 de estúdio do ElevenLabs para WAV 24kHz mono limpo (sem noisereduce)."""
    with tempfile.TemporaryDirectory() as tmp:
        raw_wav = Path(tmp) / "raw.wav"
        subprocess.run(
            ["ffmpeg", "-y", "-loglevel", "error", "-i", str(src_mp3), "-ac", "1", "-ar", "24000", str(raw_wav)],
            check=True,
        )
        with wave.open(str(raw_wav), "rb") as wf:
            frames = wf.readframes(wf.getnframes())
        audio = np.frombuffer(frames, dtype=np.int16).astype(np.float32) / 32768.0
        idx = np.where(np.abs(audio) > 0.008)[0]
        if len(idx) > 0:
            audio = audio[max(0, idx[0] - 1200): min(len(audio), idx[-1] + 2400)]
        rms = float(np.sqrt(np.mean(audio ** 2))) or 1e-9
        audio = audio * (10 ** (-18.0 / 20.0) / rms)
        peak = float(np.max(np.abs(audio)))
        if peak > 0.92:
            audio = audio / peak * 0.92
        pcm = (np.clip(audio, -1.0, 1.0) * 32767.0).astype(np.int16)
        with wave.open(str(dst_wav), "wb") as wf:
            wf.setnchannels(1)
            wf.setsampwidth(2)
            wf.setframerate(24000)
            wf.writeframes(pcm.tobytes())
        return round(len(pcm) / 24000.0, 2)


def main() -> None:
    el.load_env_files()
    api_key = el.require_api_key()
    CLONER_VOZES.mkdir(parents=True, exist_ok=True)
    SKILL_ASSETS.mkdir(parents=True, exist_ok=True)

    # Limpa aliases antigos de estúdio para manter a lista limpa sob Voice1-Claudio_*
    for old_base in ("alem_do_grid_studio", "alem_do_grid_intenso", "alem_do_grid_calmo"):
        for ext in (".wav", ".txt"):
            (CLONER_VOZES / f"{old_base}{ext}").unlink(missing_ok=True)

    for prof in PROFILES:
        url = f"https://api.elevenlabs.io/v1/text-to-speech/{VOICE_ID}?output_format=mp3_44100_192"
        payload = {
            "text": prof["text"],
            "model_id": "eleven_multilingual_v2",
            "language_code": "pt",
            "voice_settings": prof["settings"],
        }
        req = urllib.request.Request(
            url,
            data=json.dumps(payload).encode("utf-8"),
            headers={"xi-api-key": api_key, "Content-Type": "application/json", "Accept": "audio/mpeg"},
            method="POST",
        )
        with urllib.request.urlopen(req, timeout=60) as resp:
            mp3_bytes = resp.read()

        with tempfile.TemporaryDirectory() as tmp:
            mp3_tmp = Path(tmp) / f"{prof['name']}.mp3"
            mp3_tmp.write_bytes(mp3_bytes)
            wav_cloner = CLONER_VOZES / f"{prof['name']}.wav"
            txt_cloner = CLONER_VOZES / f"{prof['name']}.txt"
            dur = normalize_studio_wav_24k(mp3_tmp, wav_cloner)
            txt_cloner.write_text(prof["text"], encoding="utf-8")
            shutil.copy2(wav_cloner, SKILL_ASSETS / wav_cloner.name)
            shutil.copy2(txt_cloner, SKILL_ASSETS / txt_cloner.name)
            print(f"OK {prof['name']}.wav ({dur}s)", flush=True)

    # Reinicia KoboldCpp para carregar todos os 7 perfis da Voice1-Claudio
    try:
        urllib.request.urlopen(
            urllib.request.Request(f"{CLONER_URL}/api/engine/stop", data=b"{}", headers={"Content-Type": "application/json"}, method="POST"),
            timeout=10,
        )
        urllib.request.urlopen(
            urllib.request.Request(
                f"{CLONER_URL}/api/engine/start",
                data=json.dumps({"mode": "gpu", "model": "qwen3-tts-1.7b-base-q8.gguf"}).encode("utf-8"),
                headers={"Content-Type": "application/json"},
                method="POST",
            ),
            timeout=90,
        )
        print("KoboldCpp reiniciado com todos os 7 perfis Voice1-Claudio!", flush=True)
    except Exception as exc:
        print(f"Aviso ao reiniciar KoboldCpp: {exc}", flush=True)


if __name__ == "__main__":
    main()
