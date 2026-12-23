"""Transcreve arquivos sem dica de vocabulário (para ver como a pronúncia soa de verdade)."""
import subprocess, sys
import numpy as np
from faster_whisper import WhisperModel
m = WhisperModel("small", device="cpu", compute_type="int8")
for f in sys.argv[1:]:
    raw = subprocess.run(["ffmpeg", "-v", "error", "-i", f, "-ac", "1", "-ar", "16000", "-f", "s16le", "-"], capture_output=True).stdout
    a = np.frombuffer(raw, np.int16).astype(np.float32) / 32768
    for lang in ("pt", "en"):
        s, _ = m.transcribe(a, language=lang, beam_size=5)
        print(f"[{lang}] {f.split(chr(92))[-1].split('/')[-1]}: " + " ".join(x.text.strip() for x in s), flush=True)
