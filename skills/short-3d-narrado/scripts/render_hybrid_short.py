#!/usr/bin/env python3
"""Zero-Node Headless Chrome CDP + Three.js WebGL2 + HTML/SVG HUD Video Renderer.

Renders any deterministic HTML scene exposing `window.renderAt(t)` and `window.__ready = true`
straight to H.264 MP4 on GPU (Direct3D11 / ANGLE) using installed Google Chrome or Microsoft Edge
and pure-Python stdlib WebSocket CDP — no Node, npm, Remotion, or Playwright required.

Usage:
  # 1. Generate a 4x4 QA contact sheet of stills BEFORE full render
  python render_hybrid_short.py --html scene.html --duration 65 --stills out/qa_sheet.jpg

  # 2. Fast proxy preview (540x960 @ 24fps) for user approval
  python render_hybrid_short.py --html scene.html --duration 65 --proxy --audio audio/narration_full.wav --out out/preview.mp4

  # 3. Full HD final vertical render (1080x1920 @ 30fps) with narration + music + SFX muxed to -14 LUFS
  python render_hybrid_short.py --html scene.html --duration 65 --audio audio/narration_full.wav --music audio/music.wav --sfx audio/sfx.wav --out out/final_short.mp4
"""

import argparse
import base64
import json
import math
import os
import shutil
import socket
import struct
import subprocess
import sys
import tempfile
import time
import urllib.request
from urllib.parse import urlparse
from PIL import Image, ImageDraw, ImageFont


BROWSER_CANDIDATES = [
    r"C:\Program Files\Google\Chrome\Application\chrome.exe",
    r"C:\Program Files (x86)\Google\Chrome\Application\chrome.exe",
    r"C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe",
    r"C:\Program Files\Microsoft\Edge\Application\msedge.exe",
]


def find_browser() -> str:
    for p in BROWSER_CANDIDATES:
        if os.path.exists(p):
            return p
    sys.exit("ERRO: Google Chrome ou Microsoft Edge nao encontrado.")


def find_free_port() -> int:
    with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as s:
        s.bind(("127.0.0.1", 0))
        return s.getsockname()[1]


class MiniCDP:
    """Minimal RFC-6455 WebSocket client for Chrome DevTools Protocol using pure Python stdlib."""

    def __init__(self, ws_url: str):
        u = urlparse(ws_url)
        self.sock = socket.create_connection((u.hostname, u.port), timeout=30)
        key = base64.b64encode(os.urandom(16)).decode("ascii")
        req = (
            f"GET {u.path} HTTP/1.1\r\n"
            f"Host: {u.hostname}:{u.port}\r\n"
            "Upgrade: websocket\r\n"
            "Connection: Upgrade\r\n"
            f"Sec-WebSocket-Key: {key}\r\n"
            "Sec-WebSocket-Version: 13\r\n\r\n"
        )
        self.sock.sendall(req.encode("ascii"))
        buf = b""
        while b"\r\n\r\n" not in buf:
            chunk = self.sock.recv(4096)
            if not chunk:
                raise EOFError("Handshake failed")
            buf += chunk
        self.msg_id = 0

    def _send(self, payload: bytes, opcode: int = 0x1) -> None:
        mask = os.urandom(4)
        n = len(payload)
        hdr = bytearray([0x80 | opcode])
        if n < 126:
            hdr.append(0x80 | n)
        elif n < 65536:
            hdr.append(0x80 | 126)
            hdr.extend(struct.pack("!H", n))
        else:
            hdr.append(0x80 | 127)
            hdr.extend(struct.pack("!Q", n))
        hdr.extend(mask)
        masked = bytes(b ^ mask[i & 3] for i, b in enumerate(payload))
        self.sock.sendall(bytes(hdr) + masked)

    def _recv_exact(self, n: int) -> bytes:
        out = bytearray()
        while len(out) < n:
            chunk = self.sock.recv(n - len(out))
            if not chunk:
                raise EOFError("Socket closed")
            out.extend(chunk)
        return bytes(out)

    def _recv(self) -> str:
        chunks = []
        while True:
            b0, b1 = self._recv_exact(2)
            fin = b0 & 0x80
            opcode = b0 & 0x0F
            ln = b1 & 0x7F
            if ln == 126:
                ln = struct.unpack("!H", self._recv_exact(2))[0]
            elif ln == 127:
                ln = struct.unpack("!Q", self._recv_exact(8))[0]
            mask = self._recv_exact(4) if (b1 & 0x80) else None
            data = self._recv_exact(ln)
            if mask:
                data = bytes(b ^ mask[i & 3] for i, b in enumerate(data))
            if opcode == 0x8:
                raise EOFError("WebSocket closed by browser")
            if opcode == 0x9:
                self._send(data, opcode=0xA)
                continue
            chunks.append(data)
            if fin:
                return b"".join(chunks).decode("utf-8")

    def call(self, method: str, params: dict | None = None) -> dict:
        self.msg_id += 1
        cid = self.msg_id
        self._send(json.dumps({"id": cid, "method": method, "params": params or {}}).encode("utf-8"))
        while True:
            msg = json.loads(self._recv())
            if msg.get("id") == cid:
                if "error" in msg:
                    raise RuntimeError(f"CDP {method} error: {msg['error']}")
                return msg.get("result", {})

    def close(self) -> None:
        try:
            self.sock.close()
        except OSError:
            pass


BIBLIOTECA_LOCAIS = os.environ.get("BIBLIOTECA_LOCAIS", r"D:\Cloude\biblioteca-locais")


def start_local_server(scene_dir: str):
    """Serve scene_dir at / and skill templates at /__skill__/ over localhost HTTP (eliminates file:// CORS)."""
    import http.server
    import threading

    skill_tpl_dir = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "templates"))

    class DualHandler(http.server.SimpleHTTPRequestHandler):
        def translate_path(self, path: str) -> str:
            clean = path.split("?", 1)[0].split("#", 1)[0]
            if clean.startswith("/__skill__/"):
                rel = clean[len("/__skill__/"):].lstrip("/")
                return os.path.join(skill_tpl_dir, rel.replace("/", os.sep))
            if clean.startswith("/__locais__/"):
                # biblioteca de locais (HDRI, texturas, modelos CC0): skill biblioteca-locais
                rel = clean[len("/__locais__/"):].lstrip("/")
                return os.path.join(BIBLIOTECA_LOCAIS, rel.replace("/", os.sep))
            rel = clean.lstrip("/")
            return os.path.join(scene_dir, rel.replace("/", os.sep))

        def log_message(self, format, *args):
            pass

    httpd = http.server.ThreadingHTTPServer(("127.0.0.1", 0), DualHandler)
    port = httpd.server_address[1]
    threading.Thread(target=httpd.serve_forever, daemon=True).start()
    return httpd, port


def launch_scene(html_path: str, width: int, height: int):
    browser = find_browser()
    port = find_free_port()
    profile_dir = tempfile.mkdtemp(prefix="corrida_cdp_")
    abs_html = os.path.abspath(html_path)
    httpd, http_port = start_local_server(os.path.dirname(abs_html))
    url = f"http://127.0.0.1:{http_port}/{os.path.basename(abs_html)}?w={width}&h={height}"

    proc = subprocess.Popen(
        [
            browser,
            "--headless=new",
            f"--remote-debugging-port={port}",
            "--remote-allow-origins=*",
            f"--user-data-dir={profile_dir}",
            f"--window-size={width},{height}",
            "--force-device-scale-factor=1",
            "--hide-scrollbars",
            "--mute-audio",
            "--no-first-run",
            "--no-default-browser-check",
            "--allow-file-access-from-files",
            "--disable-background-timer-throttling",
            "--disable-renderer-backgrounding",
            url,
        ],
        stdout=subprocess.DEVNULL,
        stderr=subprocess.DEVNULL,
    )

    tabs = None
    for _ in range(40):
        try:
            raw = urllib.request.urlopen(f"http://127.0.0.1:{port}/json", timeout=2).read().decode("utf-8")
            pages = [t for t in json.loads(raw) if t.get("type") == "page"]
            if pages:
                tabs = pages
                break
        except Exception:
            pass
        time.sleep(0.25)

    if not tabs:
        proc.terminate()
        shutil.rmtree(profile_dir, ignore_errors=True)
        sys.exit("ERRO: Falha ao conectar na porta CDP do navegador.")

    cdp = MiniCDP(tabs[0]["webSocketDebuggerUrl"])
    cdp.call(
        "Emulation.setDeviceMetricsOverride",
        {"width": width, "height": height, "deviceScaleFactor": 1, "mobile": False},
    )

    ready = False
    for _ in range(450):  # até ~90 s: cenas com muitos .glb demoram a carregar
        res = cdp.call("Runtime.evaluate", {"expression": "Boolean(window.__ready)", "returnByValue": True})
        if res.get("result", {}).get("value") is True:
            ready = True
            break
        err = cdp.call("Runtime.evaluate", {"expression": "window.__sceneError || ''", "returnByValue": True})
        err_msg = err.get("result", {}).get("value", "")
        if err_msg:
            proc.terminate()
            shutil.rmtree(profile_dir, ignore_errors=True)
            sys.exit(f"ERRO JS na cena: {err_msg}")
        time.sleep(0.2)

    if not ready:
        # o erro mais comum é dentro do primeiro renderAt (fora do try da cena): roda de novo e mostra a pilha
        probe = cdp.call("Runtime.evaluate", {"expression": "(() => { try { if (!window.renderAt) return 'renderAt não definido (erro de import/módulo?)'; window.renderAt(0); return 'renderAt(0) ok'; } catch (e) { return String(e && e.stack || e); } })()", "returnByValue": True})
        proc.terminate()
        shutil.rmtree(profile_dir, ignore_errors=True)
        sys.exit("ERRO: Timeout aguardando window.__ready === true na cena HTML.\n" + str(probe.get("result", {}).get("value", "")))

    gpu_res = cdp.call("Runtime.evaluate", {"expression": "window.__gpu || 'WebGL'", "returnByValue": True})
    print(f"Motor ativo: {gpu_res.get('result', {}).get('value')} ({width}x{height})")
    return proc, cdp, profile_dir


def capture_frame_bytes(cdp: MiniCDP, t: float, quality: int = 94) -> bytes:
    res = cdp.call("Runtime.evaluate", {"expression": f"window.renderAt({t:.6f})", "awaitPromise": True, "returnByValue": True})
    if "exceptionDetails" in res:
        raise RuntimeError(f"Erro em renderAt({t}): {res['exceptionDetails']}")
    shot = cdp.call("Page.captureScreenshot", {"format": "jpeg", "quality": quality, "optimizeForSpeed": True})
    return base64.b64decode(shot["data"])


def render_stills_sheet(cdp: MiniCDP, duration: float, out_jpg: str, count: int = 16, times=None, landscape=False, start=0.0) -> None:
    os.makedirs(os.path.dirname(os.path.abspath(out_jpg)), exist_ok=True)
    if times:
        count = len(times)
    cols = 4
    rows = math.ceil(count / cols)
    tw, th = (480, 270) if landscape else (360, 640)
    sheet = Image.new("RGB", (cols * tw, rows * th), (10, 12, 18))
    font_path = r"C:\Windows\Fonts\segoeuib.ttf"
    font = ImageFont.truetype(font_path, 22) if os.path.exists(font_path) else ImageFont.load_default()

    for i in range(count):
        t = times[i] if times else start + (duration * (i + 0.35)) / count
        jpg_bytes = capture_frame_bytes(cdp, t, quality=92)
        from io import BytesIO
        im = Image.open(BytesIO(jpg_bytes)).convert("RGB").resize((tw, th), Image.Resampling.LANCZOS)
        dr = ImageDraw.Draw(im)
        dr.rectangle((8, 8, 124, 38), fill=(0, 0, 0))
        dr.text((14, 9), f"{int(t // 60)}:{t % 60:04.1f}", font=font, fill=(255, 222, 18))
        sheet.paste(im, ((i % cols) * tw, (i // cols) * th))

    sheet.save(out_jpg, quality=92)
    print(f"QA Contact Sheet salva em: {out_jpg}")


def scan_overlaps(cdp: MiniCDP, t0: float, t1: float, step: float = 0.05) -> list:
    """Carro atravessando carro: lê window.__overlap (preenchido pelo renderMain do template) em toda a cena."""
    hits = []
    t = t0
    while t <= t1:
        res = cdp.call("Runtime.evaluate", {"expression": f"(window.renderAt({t:.4f}), window.__overlap || null)", "returnByValue": True})
        v = res.get("result", {}).get("value")
        if v and (not hits or t - hits[-1][1] > step * 1.5 or hits[-1][2].split()[0] != v.split()[0]):
            hits.append([t, t, v])
        elif v:
            hits[-1][1] = t
        t += step
    return hits


def render_video(args: argparse.Namespace, cdp: MiniCDP, width: int, height: int, fps: int) -> None:
    os.makedirs(os.path.dirname(os.path.abspath(args.out)), exist_ok=True)
    t_start = args.start or 0.0
    t_end = args.end if args.end else args.duration
    total_frames = int(math.ceil((t_end - t_start) * fps))
    raw_mp4 = args.out + ".raw_video.mp4" if (args.audio or args.ass) else args.out

    ffmpeg_cmd = [
        "ffmpeg", "-y",
        "-f", "image2pipe", "-vcodec", "mjpeg", "-r", str(fps), "-i", "-",
        "-c:v", "libx264",
        "-preset", "ultrafast" if args.proxy else "medium",
        "-crf", "23" if args.proxy else "17",
        "-pix_fmt", "yuv420p",
        "-movflags", "+faststart",
        raw_mp4,
    ]
    enc = subprocess.Popen(ffmpeg_cmd, stdin=subprocess.PIPE)
    t0 = time.perf_counter()

    for fi in range(total_frames):
        t = t_start + fi / fps
        jpg = capture_frame_bytes(cdp, t, quality=86 if args.proxy else 95)
        enc.stdin.write(jpg)
        if fi % max(1, fps * 5) == 0 or fi == total_frames - 1:
            el = max(0.01, time.perf_counter() - t0)
            print(f"Render: {fi + 1}/{total_frames} ({(fi + 1) / total_frames * 100:.1f}%) @ {(fi + 1) / el:.1f} fps")

    enc.stdin.close()
    if enc.wait() != 0:
        sys.exit("ERRO: FFmpeg falhou ao codificar os quadros.")

    if raw_mp4 == args.out:
        print(f"Vídeo salvo em: {args.out}")
        return

    # Mux audio stems + optional ASS subtitles with -14 LUFS broadcast normalization
    mux_cmd = ["ffmpeg", "-y", "-i", raw_mp4]
    idx = 1
    a_filters = []
    mix_labels = []

    if args.audio and os.path.exists(args.audio):
        mux_cmd.extend(["-i", args.audio])
        a_filters.append(f"[{idx}:a]volume=1.0[v]")
        mix_labels.append("[v]")
        idx += 1
    if args.music and os.path.exists(args.music):
        mux_cmd.extend(["-i", args.music])
        a_filters.append(f"[{idx}:a]volume={args.music_vol}[m]")
        mix_labels.append("[m]")
        idx += 1
    if args.sfx and os.path.exists(args.sfx):
        mux_cmd.extend(["-i", args.sfx])
        a_filters.append(f"[{idx}:a]volume={args.sfx_vol}[s]")
        mix_labels.append("[s]")
        idx += 1

    if args.ass and os.path.exists(args.ass):
        ass_esc = os.path.abspath(args.ass).replace("\\", "/").replace(":", "\\:")
        mux_cmd.extend(["-vf", f"ass='{ass_esc}'", "-c:v", "libx264", "-preset", "medium", "-crf", "17", "-pix_fmt", "yuv420p"])
    else:
        mux_cmd.extend(["-c:v", "copy"])

    if mix_labels:
        fc = ";".join(a_filters) + f";{''.join(mix_labels)}amix=inputs={len(mix_labels)}:duration=first:normalize=0,loudnorm=I=-14:TP=-1.5:LRA=11[aout]"
        mux_cmd.extend(["-filter_complex", fc, "-map", "0:v:0", "-map", "[aout]", "-c:a", "aac", "-b:a", "192k"])

    mux_cmd.extend(["-movflags", "+faststart", args.out])
    subprocess.run(mux_cmd, check=True)
    if os.path.exists(raw_mp4):
        os.remove(raw_mp4)
    print(f"Vídeo final pronto (-14 LUFS): {args.out}")


def main() -> None:
    ap = argparse.ArgumentParser(description="Headless Chrome CDP + Three.js Hybrid 2D/3D Renderer")
    ap.add_argument("--html", required=True, help="Path to scene HTML file")
    ap.add_argument("--duration", type=float, required=True, help="Total duration in seconds")
    ap.add_argument("--out", default="out/short.mp4", help="Output MP4 path")
    ap.add_argument("--stills", help="Render a 4x4 QA contact sheet JPG instead of full video")
    ap.add_argument("--stills-count", type=int, default=16, help="Number of frames in contact sheet")
    ap.add_argument("--proxy", action="store_true", help="Fast 540x960 @ 24fps preview render")
    ap.add_argument("--2k", dest="two_k", action="store_true", help="2K vertical 1440x2560 @ 30fps render")
    ap.add_argument("--fps", type=int, default=None, help="Override FPS")
    ap.add_argument("--landscape", action="store_true", help="16:9 horizontal: 1920x1080 (proxy 960x540)")
    ap.add_argument("--start", type=float, default=0.0, help="Render only from this time (s); video starts here")
    ap.add_argument("--end", type=float, default=None, help="Render only until this time (s)")
    ap.add_argument("--times", help="Stills at exact times, comma-separated (s)")
    ap.add_argument("--audio", help="Voiceover WAV/MP3 path")
    ap.add_argument("--music", help="Background music WAV/MP3 path")
    ap.add_argument("--sfx", help="SFX track WAV/MP3 path")
    ap.add_argument("--ass", help="Optional ASS subtitle file if not rendered in HTML HUD")
    ap.add_argument("--music-vol", type=float, default=0.11, help="Music gain (~-19 dB under voice)")
    ap.add_argument("--sfx-vol", type=float, default=0.50, help="SFX gain (-6 dB)")
    ap.add_argument("--allow-overlap", action="store_true", help="Pula a checagem de carros sobrepostos (não usar no render final)")
    args = ap.parse_args()

    if args.landscape and args.proxy:
        w, h, fps = 960, 540, args.fps or 24
    elif args.landscape:
        w, h, fps = 1920, 1080, args.fps or 30
    elif args.proxy:
        w, h, fps = 540, 960, args.fps or 24
    elif args.two_k:
        w, h, fps = 1440, 2560, args.fps or 30
    else:
        w, h, fps = 1080, 1920, args.fps or 30

    proc, cdp, profile_dir = launch_scene(args.html, w, h)
    try:
        if args.stills:
            times = [float(x) for x in args.times.split(",")] if args.times else None
            span = (args.end or args.duration) - (args.start or 0.0)
            render_stills_sheet(cdp, span, args.stills, count=args.stills_count, times=times, landscape=args.landscape, start=args.start or 0.0)
        else:
            if not args.allow_overlap:  # QA obrigatório: o usuário reprovou carros sobrepostos (03/12/2026)
                hits = scan_overlaps(cdp, args.start or 0.0, args.end or args.duration)
                if hits:
                    print("ERRO: carros sobrepostos (um atravessando o outro). Corrija os planos antes do render:")
                    for a, b, v in hits:
                        print(f"  {a:7.2f}s - {b:7.2f}s  {v}")
                    sys.exit(2)
                has = cdp.call("Runtime.evaluate", {"expression": "'__overlap' in window", "returnByValue": True})
                if not has.get("result", {}).get("value"):
                    print("AVISO: a cena não define window.__overlap; a checagem de carros sobrepostos não rodou (ver SKILL.md, Passo 4)")
                else:
                    print("QA: nenhum carro sobreposto")
            render_video(args, cdp, w, h, fps)
    finally:
        cdp.close()
        proc.terminate()
        shutil.rmtree(profile_dir, ignore_errors=True)


if __name__ == "__main__":
    main()
