import io
import json
import os
import re
import shutil
import subprocess
import sys
import tempfile
import threading
import time
import urllib.error
import urllib.request
import wave
from http import HTTPStatus
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import urlparse

import numpy as np

from preparar_voz import achar_ffmpeg, preparar

APP_DIR = Path(__file__).resolve().parent
MODELOS_DIR = APP_DIR / "modelos"
VOZES_DIR = APP_DIR / "vozes"
SAIDAS_DIR = APP_DIR / "saidas"
INDEX_FILE = APP_DIR / "index.html"

KOBOLD_EXE = MODELOS_DIR / "koboldcpp-nocuda.exe"
DEFAULT_MODEL = MODELOS_DIR / "qwen3-tts-1.7b-base-q8.gguf"
KOBOLD_PORT = int(os.environ.get("CLONADOR_KOBOLD_PORT", "5001"))
WEB_PORT = int(os.environ.get("CLONADOR_WEB_PORT", "8770"))


def find_gguf_models() -> list[str]:
    if not MODELOS_DIR.exists():
        return []
    return sorted([p.name for p in MODELOS_DIR.glob("*.gguf")])


def split_text_smart(text: str, max_chars: int = 240) -> list[str]:
    """Divide texto longo em frases para manter o timbre da voz estável."""
    paragraphs = [p.strip() for p in re.split(r"\n\s*\n", text.strip()) if p.strip()]
    chunks: list[str] = []
    for para in paragraphs:
        sentences = [s.strip() for s in re.split(r"(?<=[.!?…])\s+", para) if s.strip()]
        buf = ""
        for sent in sentences:
            if buf and len(buf) + 1 + len(sent) > max_chars:
                chunks.append(buf)
                buf = sent
            else:
                buf = f"{buf} {sent}".strip()
        if buf:
            chunks.append(buf)
    return chunks or [text.strip()]


def read_wav_pcm16(raw_bytes: bytes) -> tuple[np.ndarray, int]:
    with wave.open(io.BytesIO(raw_bytes), "rb") as wf:
        ch = wf.getnchannels()
        sr = wf.getframerate()
        frames = wf.readframes(wf.getnframes())
    pcm = np.frombuffer(frames, dtype=np.int16)
    if ch > 1:
        pcm = pcm.reshape(-1, ch)[:, 0]
    return pcm, sr


def trim_silence(pcm: np.ndarray, sr: int) -> np.ndarray:
    idx = np.where(np.abs(pcm.astype(np.int32)) > 260)[0]
    if len(idx) == 0:
        return pcm
    return pcm[max(0, idx[0] - int(0.03 * sr)): min(len(pcm), idx[-1] + int(0.08 * sr))]


class ClonerManager:
    def __init__(self) -> None:
        VOZES_DIR.mkdir(parents=True, exist_ok=True)
        SAIDAS_DIR.mkdir(parents=True, exist_ok=True)
        self.lock = threading.Lock()
        self.kobold_proc: subprocess.Popen | None = None
        self.kobold_mode: str = "gpu"
        self.kobold_model: str = DEFAULT_MODEL.name if DEFAULT_MODEL.exists() else (find_gguf_models()[0] if find_gguf_models() else "")
        self.kobold_status: str = "stopped"  # stopped, starting, ready, error
        self.kobold_error: str = ""

    def is_kobold_alive(self) -> bool:
        try:
            with urllib.request.urlopen(f"http://127.0.0.1:{KOBOLD_PORT}/api/v1/model", timeout=1.5) as r:
                return r.status == 200
        except Exception:
            return False

    def start_kobold(self, mode: str = "gpu", model_name: str = "") -> dict:
        if self.is_kobold_alive():
            with self.lock:
                self.kobold_status = "ready"
            return {"ok": True, "status": "ready"}

        if not KOBOLD_EXE.exists():
            raise RuntimeError(f"Motor não encontrado: {KOBOLD_EXE}")

        chosen_model = model_name or self.kobold_model
        model_path = MODELOS_DIR / chosen_model if chosen_model else DEFAULT_MODEL
        if not model_path.exists():
            raise RuntimeError(
                "Nenhum modelo .gguf encontrado na pasta 'modelos/'. "
                "Coloque o arquivo qwen3-tts-1.7b-base-q8.gguf em modelos/."
            )

        with self.lock:
            if self.kobold_proc and self.kobold_proc.poll() is None:
                return {"ok": True, "status": self.kobold_status}
            self.kobold_mode = mode
            self.kobold_model = model_path.name
            self.kobold_status = "starting"
            self.kobold_error = ""

        cmd = [
            str(KOBOLD_EXE),
            "--ttsmodel",
            str(model_path),
            "--ttsdir",
            str(VOZES_DIR),
            "--port",
            str(KOBOLD_PORT),
            "--skiplauncher",
            "--quiet",
        ]
        if mode == "cpu":
            cmd.append("--usecpu")
        else:
            cmd += ["--ttsgpu", "--usevulkan"]

        proc = subprocess.Popen(
            cmd,
            cwd=str(APP_DIR),
            stdout=subprocess.PIPE,
            stderr=subprocess.STDOUT,
            text=True,
            encoding="utf-8",
            errors="replace",
            creationflags=getattr(subprocess, "CREATE_NO_WINDOW", 0),
        )
        with self.lock:
            self.kobold_proc = proc

        def _watch():
            last_lines: list[str] = []
            if proc.stdout:
                for line in proc.stdout:
                    s = line.strip()
                    if s:
                        last_lines.append(s)
                        if len(last_lines) > 20:
                            last_lines.pop(0)
            rc = proc.wait()
            with self.lock:
                if self.kobold_proc is proc:
                    self.kobold_proc = None
                if self.kobold_status != "stopped":
                    self.kobold_status = "error"
                    self.kobold_error = f"Motor encerrou (código {rc}). " + (" | ".join(last_lines[-3:]) if last_lines else "")

        threading.Thread(target=_watch, daemon=True).start()

        # Poll up to 45s for KoboldCpp HTTP API
        for _ in range(90):
            if proc.poll() is not None:
                break
            if self.is_kobold_alive():
                with self.lock:
                    self.kobold_status = "ready"
                return {"ok": True, "status": "ready"}
            time.sleep(0.5)

        with self.lock:
            if self.kobold_status == "error":
                raise RuntimeError(self.kobold_error)
            if self.is_kobold_alive():
                self.kobold_status = "ready"
                return {"ok": True, "status": "ready"}
            return {"ok": True, "status": "starting"}

    def stop_kobold(self) -> None:
        with self.lock:
            self.kobold_status = "stopped"
            proc = self.kobold_proc
            self.kobold_proc = None
        if proc and proc.poll() is None:
            subprocess.run(
                ["taskkill", "/F", "/T", "/PID", str(proc.pid)],
                capture_output=True,
                creationflags=getattr(subprocess, "CREATE_NO_WINDOW", 0),
            )

    def restart_kobold_if_running(self) -> None:
        """KoboldCpp lê --ttsdir ao subir; reinicia quando uma nova voz é adicionada."""
        was_running = self.is_kobold_alive()
        mode = self.kobold_mode
        model = self.kobold_model
        if was_running:
            self.stop_kobold()
            time.sleep(0.4)
            self.start_kobold(mode=mode, model_name=model)

    def list_voices(self) -> list[dict]:
        voices = []
        for wav in sorted(VOZES_DIR.glob("*.wav")):
            txt = wav.with_suffix(".txt")
            ref_txt = txt.read_text(encoding="utf-8").strip() if txt.exists() else ""
            dur = 0.0
            try:
                with wave.open(str(wav), "rb") as wf:
                    dur = round(wf.getnframes() / wf.getframerate(), 1)
            except Exception:
                pass
            voices.append({
                "filename": wav.name,
                "name": wav.stem,
                "duration_s": dur,
                "reference_text": ref_txt,
            })
        return voices

    def list_outputs(self) -> list[dict]:
        files = []
        for f in sorted(SAIDAS_DIR.iterdir(), key=lambda p: p.stat().st_mtime, reverse=True):
            if f.is_file() and f.suffix.lower() in (".wav", ".mp3"):
                files.append({
                    "filename": f.name,
                    "size_kb": round(f.stat().st_size / 1024, 1),
                    "created": f.stat().st_mtime,
                })
        return files[:30]

    def generate_voice(
        self,
        *,
        voice_filename: str,
        text: str,
        language: str = "portuguese",
        temperature: float = 0.3,
        seed: int = 21,
        output_format: str = "mp3",
    ) -> dict:
        if not text.strip():
            raise ValueError("Digite o texto que deseja gerar com a voz clonada.")
        wav_ref = VOZES_DIR / voice_filename
        if not wav_ref.exists():
            raise ValueError(f"Voz não encontrada: {voice_filename}")

        if not self.is_kobold_alive():
            self.start_kobold(mode=self.kobold_mode, model_name=self.kobold_model)
            if not self.is_kobold_alive():
                raise RuntimeError("O motor KoboldCpp ainda está carregando o modelo. Tente em alguns segundos.")

        txt_ref = wav_ref.with_suffix(".txt")
        ref_text = txt_ref.read_text(encoding="utf-8").strip() if txt_ref.exists() else ""
        chunks = split_text_smart(text)

        all_pcm: list[np.ndarray] = []
        sample_rate = 24000
        url = f"http://127.0.0.1:{KOBOLD_PORT}/api/extra/tts"

        for idx, chunk in enumerate(chunks):
            payload = {
                "voice": voice_filename,
                "language": language,
                "reference_text": ref_text,
                "input": chunk,
                "seed": int(seed),
                "temperature": float(temperature),
            }
            req = urllib.request.Request(
                url,
                data=json.dumps(payload).encode("utf-8"),
                headers={"Content-Type": "application/json"},
                method="POST",
            )
            try:
                with urllib.request.urlopen(req, timeout=240) as resp:
                    raw = resp.read()
            except urllib.error.HTTPError as e:
                detail = e.read().decode("utf-8", errors="replace")[:250]
                raise RuntimeError(f"Erro no motor ({e.code}): {detail}")

            pcm, sr = read_wav_pcm16(raw)
            sample_rate = sr
            pcm = trim_silence(pcm, sr)
            all_pcm.append(pcm)
            if idx < len(chunks) - 1:
                # Pausa natural de 0,32s entre frases
                all_pcm.append(np.zeros(int(0.32 * sr), dtype=np.int16))

        merged = np.concatenate(all_pcm) if all_pcm else np.zeros(0, dtype=np.int16)
        stamp = time.strftime("%Y%m%d_%H%M%S")
        base_name = f"{wav_ref.stem}_{stamp}"
        wav_out = SAIDAS_DIR / f"{base_name}.wav"

        with wave.open(str(wav_out), "wb") as wf:
            wf.setnchannels(1)
            wf.setsampwidth(2)
            wf.setframerate(sample_rate)
            wf.writeframes(merged.tobytes())

        final_out = wav_out
        ffmpeg = achar_ffmpeg()
        if output_format == "mp3" and ffmpeg:
            mp3_out = SAIDAS_DIR / f"{base_name}.mp3"
            subprocess.run(
                [ffmpeg, "-y", "-loglevel", "error", "-i", str(wav_out), "-c:a", "libmp3lame", "-b:a", "192k", str(mp3_out)],
                check=True,
                creationflags=getattr(subprocess, "CREATE_NO_WINDOW", 0),
            )
            wav_out.unlink(missing_ok=True)
            final_out = mp3_out

        return {
            "filename": final_out.name,
            "path": str(final_out),
            "duration_s": round(len(merged) / sample_rate, 2),
            "chunks": len(chunks),
        }


MANAGER = ClonerManager()


class Handler(BaseHTTPRequestHandler):
    def log_message(self, format, *args):
        return

    def _send_json(self, data: dict, status: int = 200) -> None:
        body = json.dumps(data, ensure_ascii=False).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        self.wfile.write(body)

    def _read_json(self) -> dict:
        ln = int(self.headers.get("Content-Length", 0))
        return json.loads(self.rfile.read(ln).decode("utf-8")) if ln > 0 else {}

    def do_GET(self):
        parsed = urlparse(self.path)
        if parsed.path in ("/", "/index.html"):
            content = INDEX_FILE.read_bytes()
            self.send_response(HTTPStatus.OK)
            self.send_header("Content-Type", "text/html; charset=utf-8")
            self.send_header("Content-Length", str(len(content)))
            self.end_headers()
            self.wfile.write(content)
            return

        if parsed.path == "/api/status":
            alive = MANAGER.is_kobold_alive()
            status = "ready" if alive else MANAGER.kobold_status
            self._send_json({
                "ok": True,
                "engine_status": status,
                "engine_error": MANAGER.kobold_error,
                "engine_mode": MANAGER.kobold_mode,
                "engine_model": MANAGER.kobold_model,
                "models": find_gguf_models(),
                "kobold_exe_ok": KOBOLD_EXE.exists(),
                "ffmpeg_ok": bool(achar_ffmpeg()),
                "voices": MANAGER.list_voices(),
                "outputs": MANAGER.list_outputs(),
            })
            return

        if parsed.path.startswith("/saidas/"):
            fname = Path(parsed.path).name
            fpath = SAIDAS_DIR / fname
            if fpath.is_file():
                data = fpath.read_bytes()
                ctype = "audio/mpeg" if fpath.suffix.lower() == ".mp3" else "audio/wav"
                self.send_response(HTTPStatus.OK)
                self.send_header("Content-Type", ctype)
                self.send_header("Content-Length", str(len(data)))
                self.end_headers()
                self.wfile.write(data)
                return

        self.send_error(HTTPStatus.NOT_FOUND)

    def do_POST(self):
        parsed = urlparse(self.path)
        try:
            if parsed.path == "/api/upload-voice":
                # Multipart-free raw upload using headers: X-Voice-Name, X-Filename, X-Ref-Text (base64/url)
                ln = int(self.headers.get("Content-Length", 0))
                if ln <= 0:
                    self._send_json({"ok": False, "error": "Envie um arquivo de áudio."}, 400)
                    return
                raw_audio = self.rfile.read(ln)
                from urllib.parse import unquote
                voice_name = unquote(self.headers.get("X-Voice-Name", "minha_voz"))
                orig_name = unquote(self.headers.get("X-Filename", "audio.wav"))
                ref_text = unquote(self.headers.get("X-Ref-Text", ""))
                start_s = self.headers.get("X-Start-Sec", "").strip()
                end_s = self.headers.get("X-End-Sec", "").strip()

                ext = Path(orig_name).suffix or ".wav"
                with tempfile.TemporaryDirectory() as tmp:
                    tmp_file = Path(tmp) / f"upload{ext}"
                    tmp_file.write_bytes(raw_audio)
                    res = preparar(
                        tmp_file,
                        voice_name,
                        ref_text,
                        float(start_s) if start_s else None,
                        float(end_s) if end_s else None,
                    )
                MANAGER.restart_kobold_if_running()
                self._send_json({"ok": True, "voice": res})
                return

            body = self._read_json()

            if parsed.path == "/api/engine/start":
                res = MANAGER.start_kobold(
                    mode=body.get("mode", "gpu"),
                    model_name=body.get("model", ""),
                )
                self._send_json({"ok": True, **res})
                return

            if parsed.path == "/api/engine/stop":
                MANAGER.stop_kobold()
                self._send_json({"ok": True})
                return

            if parsed.path == "/api/generate":
                res = MANAGER.generate_voice(
                    voice_filename=body.get("voice", ""),
                    text=body.get("text", ""),
                    language=body.get("language", "portuguese"),
                    temperature=float(body.get("temperature", 0.3)),
                    seed=int(body.get("seed", 21)),
                    output_format=body.get("format", "mp3"),
                )
                self._send_json({"ok": True, "output": res})
                return

            if parsed.path == "/api/open-folder":
                which = body.get("which", "saidas")
                target = VOZES_DIR if which == "vozes" else SAIDAS_DIR
                target.mkdir(parents=True, exist_ok=True)
                os.startfile(str(target))
                self._send_json({"ok": True})
                return

            self.send_error(HTTPStatus.NOT_FOUND)
        except Exception as exc:
            self._send_json({"ok": False, "error": str(exc)}, 500)


def main():
    server = ThreadingHTTPServer(("127.0.0.1", WEB_PORT), Handler)
    print(f"Clonador de Voz rodando em http://127.0.0.1:{WEB_PORT}", flush=True)
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        pass
    finally:
        MANAGER.stop_kobold()
        server.server_close()


if __name__ == "__main__":
    main()
