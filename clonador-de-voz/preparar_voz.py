"""Prepara qualquer gravação (mp3, wav, m4a, ogg, vídeo) como referência limpa para clonagem de voz.

Uso via terminal:
    python preparar_voz.py <arquivo_audio> <nome_voz> [--texto "o que foi falado no trecho"] [--inicio 0] [--fim 12]

Saída:
    vozes/<nome_voz>.wav (mono 24 kHz, 8–15 s limpos e normalizados)
    vozes/<nome_voz>.txt (transcrição do trecho — melhora muito a qualidade da clonagem)
"""
from __future__ import annotations

import argparse
import shutil
import subprocess
import sys
import tempfile
import wave
from pathlib import Path

import numpy as np

RAIZ = Path(__file__).resolve().parent
PASTA_VOZES = RAIZ / "vozes"
TAXA = 24000
MIN_S, MAX_S = 8.0, 15.0


def achar_ffmpeg() -> str | None:
    found = shutil.which("ffmpeg")
    if found:
        return found
    winget_base = Path.home() / "AppData" / "Local" / "Microsoft" / "WinGet" / "Packages"
    if winget_base.exists():
        for exe in winget_base.rglob("ffmpeg.exe"):
            return str(exe)
    for cand in [Path("C:/ffmpeg/bin/ffmpeg.exe"), Path("C:/Program Files/ffmpeg/bin/ffmpeg.exe")]:
        if cand.exists():
            return str(cand)
    return None


def carregar_audio(arquivo: Path) -> np.ndarray:
    ffmpeg = achar_ffmpeg()
    if ffmpeg:
        with tempfile.TemporaryDirectory() as tmp:
            wav = Path(tmp) / "bruto.wav"
            subprocess.run(
                [ffmpeg, "-y", "-loglevel", "error", "-i", str(arquivo), "-ac", "1", "-ar", str(TAXA), str(wav)],
                check=True,
                creationflags=getattr(subprocess, "CREATE_NO_WINDOW", 0),
            )
            return _ler_wav_float32(wav)

    if arquivo.suffix.lower() == ".wav":
        return _ler_wav_float32(arquivo)
    raise RuntimeError("FFmpeg não encontrado para converter este formato. Instale o FFmpeg ou envie um arquivo .wav 24kHz mono.")


def _ler_wav_float32(wav_path: Path) -> np.ndarray:
    with wave.open(str(wav_path), "rb") as wf:
        ch = wf.getnchannels()
        sr = wf.getframerate()
        sw = wf.getsampwidth()
        frames = wf.readframes(wf.getnframes())

    if sw == 2:
        data = np.frombuffer(frames, dtype=np.int16).astype(np.float32) / 32768.0
    elif sw == 4:
        data = np.frombuffer(frames, dtype=np.int32).astype(np.float32) / 2147483648.0
    else:
        raise RuntimeError(f"Formato WAV não suportado (sample width={sw}).")

    if ch > 1:
        data = data.reshape(-1, ch).mean(axis=1)
    if sr != TAXA:
        # Linear resample fallback if wav wasn't converted by ffmpeg
        n_out = int(len(data) * TAXA / sr)
        data = np.interp(np.linspace(0, len(data) - 1, n_out), np.arange(len(data)), data).astype(np.float32)
    return data


def limpar_audio(audio: np.ndarray) -> np.ndarray:
    try:
        from scipy.signal import butter, sosfilt
        audio = sosfilt(butter(4, 80, btype="highpass", fs=TAXA, output="sos"), audio).astype(np.float32)
    except Exception:
        pass
    try:
        import noisereduce as nr
        audio = nr.reduce_noise(y=audio, sr=TAXA, stationary=True, prop_decrease=0.8).astype(np.float32)
    except Exception:
        pass
    return audio


def melhor_trecho(audio: np.ndarray) -> np.ndarray:
    """Escolhe a melhor janela contínua de 8–15 s começando e terminando numa pausa."""
    if len(audio) / TAXA <= MAX_S:
        return audio
    quadro = int(0.03 * TAXA)
    n = len(audio) // quadro
    energia = np.array([np.sqrt(np.mean(audio[i * quadro:(i + 1) * quadro] ** 2)) for i in range(n)])
    limiar = max(float(np.percentile(energia, 30)) * 2.0, 1e-4)
    fala = energia > limiar
    pausas = [i for i in range(n) if not fala[i]]
    if len(pausas) < 2:
        return audio[: int(MAX_S * TAXA)]

    melhor = (0, int(MAX_S * TAXA))
    melhor_pontos = -1.0
    for ini in pausas:
        for fim in pausas:
            dur = (fim - ini) * quadro / TAXA
            if dur < MIN_S:
                continue
            if dur > MAX_S:
                break
            pontos = float(fala[ini:fim].mean()) * dur
            if pontos > melhor_pontos:
                melhor_pontos = pontos
                melhor = (ini * quadro, fim * quadro)
    return audio[melhor[0]:melhor[1]]


def normalizar_audio(audio: np.ndarray, alvo_db: float = -20.0) -> np.ndarray:
    rms = float(np.sqrt(np.mean(audio ** 2))) or 1e-9
    audio = audio * (10 ** (alvo_db / 20.0) / rms)
    pico = float(np.max(np.abs(audio)))
    if pico > 0.95:
        audio = audio / pico * 0.95
    return audio


def salvar_wav_24k(destino: Path, audio: np.ndarray) -> None:
    pcm = (np.clip(audio, -1.0, 1.0) * 32767.0).astype(np.int16)
    with wave.open(str(destino), "wb") as wf:
        wf.setnchannels(1)
        wf.setsampwidth(2)
        wf.setframerate(TAXA)
        wf.writeframes(pcm.tobytes())


def preparar(
    origem: Path,
    nome: str,
    texto_referencia: str = "",
    inicio_s: float | None = None,
    fim_s: float | None = None,
) -> dict:
    nome_limpo = "".join(c for c in nome.strip() if c.isalnum() or c in ("-", "_")).strip("_-")
    if not nome_limpo:
        raise ValueError("Informe um nome válido para a voz (ex: joao, maria).")

    PASTA_VOZES.mkdir(parents=True, exist_ok=True)
    audio = carregar_audio(origem)
    dur_orig = len(audio) / TAXA
    audio = limpar_audio(audio)

    if inicio_s is not None or fim_s is not None:
        i0 = max(0, int((inicio_s or 0.0) * TAXA))
        i1 = min(len(audio), int((fim_s if fim_s is not None else min(dur_orig, (inicio_s or 0.0) + MAX_S)) * TAXA))
        if i1 <= i0:
            raise ValueError("Intervalo de corte inválido (fim precisa ser maior que início).")
        audio = audio[i0:i1]
    else:
        audio = melhor_trecho(audio)

    audio = normalizar_audio(audio)
    wav_out = PASTA_VOZES / f"{nome_limpo}.wav"
    txt_out = PASTA_VOZES / f"{nome_limpo}.txt"
    salvar_wav_24k(wav_out, audio)
    txt_out.write_text(texto_referencia.strip(), encoding="utf-8")

    return {
        "name": nome_limpo,
        "wav": str(wav_out),
        "txt": str(txt_out),
        "duration_s": round(len(audio) / TAXA, 2),
        "original_duration_s": round(dur_orig, 2),
        "reference_text": texto_referencia.strip(),
    }


def main():
    ap = argparse.ArgumentParser(description="Prepara um áudio para clonagem de voz local.")
    ap.add_argument("arquivo", help="Caminho do áudio/vídeo original (.mp3, .wav, .m4a, .mp4...)")
    ap.add_argument("nome", help="Nome da voz (sem espaços, ex: joao)")
    ap.add_argument("--texto", default="", help="Transcrição exata do que é dito no trecho")
    ap.add_argument("--inicio", type=float, default=None, help="Início do trecho em segundos")
    ap.add_argument("--fim", type=float, default=None, help="Fim do trecho em segundos")
    args = ap.parse_args()

    res = preparar(Path(args.arquivo), args.nome, args.texto, args.inicio, args.fim)
    print(f"Voz pronta: {res['wav']} ({res['duration_s']}s)")
    print(f"Texto salvo em: {res['txt']}")


if __name__ == "__main__":
    main()
