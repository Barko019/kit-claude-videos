#!/usr/bin/env python3
"""ElevenLabs TTS (with word-level timestamps) + SFX generator for short-3d-narrado.

Reads ELEVENLABS_API_KEY from environment, local .env, or
C:\\Users\\SEU_USUARIO\\.claude\\.env.

Usage:
  # Generate narration + narration_full.wav + timeline.json + words.json + subtitles.ass
  python elevenlabs_tts.py --scenes scenes.json --out audio/

  # Generate a sound effect (e.g., whoosh, F1 pass-by, telemetry click)
  python elevenlabs_tts.py --sfx "Formula 1 race car fast pass by whoosh" --duration 1.5 --out audio/sfx_pass.mp3

  # List available voices in your ElevenLabs account
  python elevenlabs_tts.py --list-voices
"""

import argparse
import base64
import json
import os
import subprocess
import sys
import urllib.error
import urllib.request

DEFAULT_VOICE_ID = "17ala2THZ6YghHimBcQ5"  # Voz oficial aprovada pelo usuario (Alem do Grid)
DEFAULT_MODEL_ID = "eleven_multilingual_v2"
GLOBAL_ENV_PATH = os.path.expanduser(r"~\.claude\.env")


def _load_windows_user_env(var_names: tuple[str, ...]) -> None:
    """Read Windows HKCU\\Environment fallback so newly set User vars work without app restart."""
    if sys.platform != "win32":
        return
    try:
        import winreg

        with winreg.OpenKey(winreg.HKEY_CURRENT_USER, "Environment") as key:
            for name in var_names:
                if os.environ.get(name):
                    continue
                try:
                    val, _ = winreg.QueryValueEx(key, name)
                    if isinstance(val, str) and val.strip():
                        os.environ[name] = val.strip()
                except FileNotFoundError:
                    pass
    except OSError:
        pass


def load_env_files(extra_env: str | None = None) -> None:
    """Load env vars from extra_env, cwd .env, global .env, and Windows User registry."""
    candidates = []
    if extra_env:
        candidates.append(extra_env)
    candidates.extend([os.path.join(os.getcwd(), ".env"), GLOBAL_ENV_PATH])
    for path in candidates:
        if not path or not os.path.exists(path):
            continue
        with open(path, "r", encoding="utf-8") as f:
            for raw in f:
                line = raw.strip()
                if not line or line.startswith("#") or "=" not in line:
                    continue
                k, v = line.split("=", 1)
                k = k.strip()
                v = v.strip().strip('"').strip("'")
                if k and not os.environ.get(k):
                    os.environ[k] = v
    _load_windows_user_env(("ELEVENLABS_API_KEY", "ELEVENLABS_VOICE_ID"))


def require_api_key() -> str:
    key = os.environ.get("ELEVENLABS_API_KEY", "").strip()
    if not key:
        sys.exit(
            "ERRO: ELEVENLABS_API_KEY nao encontrada no ambiente nem em .env "
            f"(verificado cwd/.env e {GLOBAL_ENV_PATH})."
        )
    return key


def api_keys() -> list:
    """Todas as chaves ElevenLabs em ordem: ELEVENLABS_API_KEY, ELEVENLABS_API_KEY_2, _3...
    Quando a cota de uma acaba (quota_exceeded), os scripts passam para a próxima. Mesma voz em todas."""
    keys = [os.environ.get("ELEVENLABS_API_KEY", "").strip()]
    n = 2
    while os.environ.get(f"ELEVENLABS_API_KEY_{n}"):
        keys.append(os.environ[f"ELEVENLABS_API_KEY_{n}"].strip()); n += 1
    keys = [k for k in keys if k]
    if not keys:
        sys.exit("ERRO: nenhuma ELEVENLABS_API_KEY encontrada.")
    return keys


def is_quota_error(code: int, body: bytes) -> bool:
    return code in (401, 402, 429) and (b"quota_exceeded" in body or b"quota" in body.lower())


_KEY_IDX = 0


def post_json(url: str, body: dict, timeout: int = 120) -> dict:
    """POST na API ElevenLabs trocando de chave sozinho quando a cota de uma acaba."""
    import json as _json, urllib.request as _ur, urllib.error as _ue
    global _KEY_IDX
    keys = api_keys()
    while True:
        req = _ur.Request(url, data=_json.dumps(body).encode(), method="POST",
                          headers={"xi-api-key": keys[_KEY_IDX], "Content-Type": "application/json"})
        try:
            return _json.loads(_ur.urlopen(req, timeout=timeout).read())
        except _ue.HTTPError as e:
            b = e.read()
            if is_quota_error(e.code, b) and _KEY_IDX + 1 < len(keys):
                _KEY_IDX += 1
                print(f"  cota esgotada; passando para a chave {_KEY_IDX + 1} de {len(keys)}", flush=True)
                continue
            raise RuntimeError(f"ElevenLabs {e.code}: {b[:400]!r}")


def ffprobe_duration(path: str) -> float:
    out = subprocess.check_output(
        [
            "ffprobe",
            "-v",
            "error",
            "-show_entries",
            "format=duration",
            "-of",
            "default=noprint_wrappers=1:nokey=1",
            path,
        ],
        text=True,
    ).strip()
    return float(out)


def alignment_to_words(alignment: dict) -> list[dict]:
    chars = alignment.get("characters", [])
    starts = alignment.get("character_start_times_seconds", [])
    ends = alignment.get("character_end_times_seconds", [])
    words = []
    cur = ""
    w_start = None
    w_end = None
    for ch, st, en in zip(chars, starts, ends):
        if ch.isspace():
            if cur:
                words.append(
                    {"text": cur, "offset": w_start, "duration": max(0.05, w_end - w_start)}
                )
                cur = ""
                w_start = None
                w_end = None
        else:
            if w_start is None:
                w_start = st
            w_end = en
            cur += ch
    if cur:
        words.append({"text": cur, "offset": w_start, "duration": max(0.05, w_end - w_start)})
    return words


def synth_scene(
    scene: dict,
    out_dir: str,
    api_key: str,
    default_voice_id: str,
    model_id: str,
    lang: str,
) -> tuple[str, float, list[dict]]:
    voice_id = scene.get("voice_id") or default_voice_id
    mp3_path = os.path.join(out_dir, f"{scene['id']}.mp3")
    url = f"https://api.elevenlabs.io/v1/text-to-speech/{voice_id}/with-timestamps"
    payload = {
        "text": scene["text"],
        "model_id": model_id,
        "language_code": scene.get("lang", lang),
        "voice_settings": {
            "stability": scene.get("stability", 0.48),
            "similarity_boost": scene.get("similarity_boost", 0.78),
            "style": scene.get("style", 0.35),
            "use_speaker_boost": True,
        },
    }
    req = urllib.request.Request(
        url,
        data=json.dumps(payload).encode("utf-8"),
        headers={
            "xi-api-key": api_key,
            "Content-Type": "application/json",
            "Accept": "application/json",
        },
        method="POST",
    )
    try:
        with urllib.request.urlopen(req, timeout=90) as resp:
            data = json.loads(resp.read().decode("utf-8"))
    except urllib.error.HTTPError as e:
        body = e.read().decode("utf-8", errors="replace")
        sys.exit(f"ElevenLabs API error {e.code} on {scene['id']}: {body}")

    audio_bytes = base64.b64decode(data["audio_base64"])
    with open(mp3_path, "wb") as f:
        f.write(audio_bytes)

    alignment = data.get("alignment") or data.get("normalized_alignment") or {}
    words = alignment_to_words(alignment)
    dur = ffprobe_duration(mp3_path)
    return mp3_path, dur, words


def fmt_ass_time(sec: float) -> str:
    sec = max(0.0, sec)
    h = int(sec // 3600)
    m = int((sec % 3600) // 60)
    s = int(sec % 60)
    cs = int(round((sec - int(sec)) * 100))
    if cs >= 100:
        cs = 99
    return f"{h}:{m:02d}:{s:02d}.{cs:02d}"


def build_short_ass(words: list[dict], out_path: str, max_words: int = 3) -> None:
    """Group word timings into punchy 2-3 word Shorts subtitles with Corrida Animada keyword color pop."""
    import re
    red_kw = {"BATE", "BATEM", "BATIDA", "QUEBRA", "QUEBROU", "ACIDENTE", "SAFETY", "CHUVA", "ULTIMO", "ÚLTIMO", "REGRA", "REGRAS", "BANIDO", "CAOS", "PERDE", "PERDEU"}
    gold_kw = {"CAMPEAO", "CAMPEÃO", "VENCE", "VENCEU", "VITORIA", "VITÓRIA", "VITORIAS", "VITÓRIAS", "POLE", "POLES", "MUNDO", "MUNDIAL", "HISTORIA", "HISTÓRIA", "SENNA", "MASSA", "VERSTAPPEN", "ALONSO", "HAMILTON", "BRASIL", "PRIMEIRO", "RECORDE"}

    groups = []
    cur = []
    for w in words:
        if cur:
            gap = w["start"] - cur[-1]["end"]
            prev_punct = cur[-1]["text"][-1:] in ".!?,;:"
            if len(cur) >= max_words or gap > 0.18 or prev_punct:
                groups.append(cur)
                cur = []
        cur.append(w)
    if cur:
        groups.append(cur)

    header = (
        "[Script Info]\n"
        "ScriptType: v4.00+\n"
        "PlayResX: 1080\n"
        "PlayResY: 1920\n"
        "WrapStyle: 2\n\n"
        "[V4+ Styles]\n"
        "Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, "
        "Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, "
        "Alignment, MarginL, MarginR, MarginV, Encoding\n"
        "Style: Default,Segoe UI Black,68,&H00FFFFFF,&H000AD6FF,&H00120D0B,&H96000000,"
        "-1,0,0,0,100,100,0,0,1,8,3,2,70,70,440,1\n\n"
        "[Events]\n"
        "Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text\n"
    )
    lines = [header]
    for idx, grp in enumerate(groups):
        start = grp[0]["start"]
        end = grp[-1]["end"]
        if idx + 1 < len(groups):
            end = min(end + 0.06, groups[idx + 1][0]["start"])
        tokens = []
        colored = False
        for x in grp:
            up = x["text"].upper()
            clean = re.sub(r"[^\wÀ-ÿ]", "", up)
            if not colored and (clean in red_kw):
                tokens.append(r"{\c&H002A2AFF&}" + up + r"{\c&H00FFFFFF&}")
                colored = True
            elif not colored and (clean in gold_kw or any(ch.isdigit() for ch in clean)):
                tokens.append(r"{\c&H000AD6FF&}" + up + r"{\c&H00FFFFFF&}")
                colored = True
            else:
                tokens.append(up)
        text = " ".join(tokens)
        lines.append(
            f"Dialogue: 0,{fmt_ass_time(start)},{fmt_ass_time(end)},Default,,0,0,0,,{text}\n"
        )
    with open(out_path, "w", encoding="utf-8") as f:
        f.writelines(lines)


def run_scenes(args: argparse.Namespace, api_key: str) -> None:
    with open(args.scenes, "r", encoding="utf-8") as f:
        raw = json.load(f)
    scenes = raw["scenes"] if isinstance(raw, dict) else raw
    os.makedirs(args.out, exist_ok=True)

    voice_id = os.environ.get("ELEVENLABS_VOICE_ID", args.voice or DEFAULT_VOICE_ID).strip()
    timeline = []
    flat_words = []
    current_t = args.lead_in
    concat_inputs = []
    filter_parts = []
    w_counter = 0

    for idx, scene in enumerate(scenes):
        print(f"[{idx + 1}/{len(scenes)}] Synthesizing {scene['id']}...")
        mp3_path, dur, words = synth_scene(
            scene, args.out, api_key, voice_id, args.model, args.lang
        )
        start_t = current_t
        end_t = start_t + dur
        scene_gap = float(scene.get("gap", args.gap))
        scene_words = []
        for w in words:
            item = {
                "id": f"w{w_counter}",
                "text": w["text"],
                "start": round(start_t + w["offset"], 3),
                "end": round(start_t + w["offset"] + w["duration"], 3),
            }
            w_counter += 1
            scene_words.append(item)
            flat_words.append(item)

        timeline.append(
            {
                "id": scene["id"],
                "title": scene.get("title", scene["id"]),
                "text": scene["text"],
                "audio_file": mp3_path,
                "start": round(start_t, 3),
                "speech_duration": round(dur, 3),
                "duration": round(dur + scene_gap, 3),
                "end": round(end_t + scene_gap, 3),
                "words": scene_words,
            }
        )
        concat_inputs.extend(["-i", mp3_path])
        delay_ms = int(round(start_t * 1000))
        filter_parts.append(f"[{idx}:a]adelay={delay_ms}|{delay_ms}[a{idx}]")
        current_t = end_t + scene_gap

    total_duration = round(current_t + args.tail_out, 3)
    mix_inputs = "".join(f"[a{i}]" for i in range(len(scenes)))
    voice_fx = (
        "highpass=f=75,"
        "acompressor=threshold=-18dB:ratio=2.2:attack=15:release=180:makeup=1.5"
    )
    filter_complex = (
        ";".join(filter_parts)
        + f";{mix_inputs}amix=inputs={len(scenes)}:duration=longest:normalize=0,"
        + f"{voice_fx},apad=whole_dur={total_duration}[out]"
    )
    narration_wav = os.path.join(args.out, "narration_full.wav")
    subprocess.run(
        [
            "ffmpeg",
            "-y",
            *concat_inputs,
            "-filter_complex",
            filter_complex,
            "-map",
            "[out]",
            "-ar",
            "44100",
            "-ac",
            "2",
            narration_wav,
        ],
        check=True,
    )

    timeline_path = os.path.join(args.out, "timeline.json")
    words_path = os.path.join(args.out, "words.json")
    ass_path = os.path.join(args.out, "subtitles.ass")
    with open(timeline_path, "w", encoding="utf-8") as f:
        json.dump({"total_duration": total_duration, "scenes": timeline}, f, ensure_ascii=False, indent=2)
    with open(words_path, "w", encoding="utf-8") as f:
        json.dump(flat_words, f, ensure_ascii=False, indent=2)
    build_short_ass(flat_words, ass_path)
    print(f"OK: {total_duration:.2f}s -> {narration_wav}, {timeline_path}, {words_path}, {ass_path}")


def run_sfx(prompt: str, duration: float, out_path: str, api_key: str) -> None:
    os.makedirs(os.path.dirname(os.path.abspath(out_path)), exist_ok=True)
    req = urllib.request.Request(
        "https://api.elevenlabs.io/v1/sound-generation",
        data=json.dumps(
            {"text": prompt, "duration_seconds": duration, "prompt_influence": 0.45}
        ).encode("utf-8"),
        headers={
            "xi-api-key": api_key,
            "Content-Type": "application/json",
            "Accept": "audio/mpeg",
        },
        method="POST",
    )
    try:
        with urllib.request.urlopen(req, timeout=60) as resp:
            audio = resp.read()
    except urllib.error.HTTPError as e:
        sys.exit(f"ElevenLabs SFX error {e.code}: {e.read().decode('utf-8', errors='replace')}")
    with open(out_path, "wb") as f:
        f.write(audio)
    print(f"OK SFX: {out_path}")


def list_voices(api_key: str) -> None:
    req = urllib.request.Request(
        "https://api.elevenlabs.io/v1/voices",
        headers={"xi-api-key": api_key, "Accept": "application/json"},
    )
    try:
        with urllib.request.urlopen(req, timeout=30) as resp:
            data = json.loads(resp.read().decode("utf-8"))
    except urllib.error.HTTPError as e:
        body = e.read().decode("utf-8", errors="replace")
        sys.exit(f"ElevenLabs API error {e.code} on /v1/voices: {body}")
    for v in data.get("voices", []):
        labels = v.get("labels", {})
        print(f"{v.get('voice_id')} | {v.get('name')} | {labels}")


def main() -> None:
    parser = argparse.ArgumentParser(description="ElevenLabs TTS with timestamps & SFX helper")
    parser.add_argument("--env", help="Path to custom .env file")
    parser.add_argument("--scenes", help="JSON file with scenes list [{id, text, voice_id?}]")
    parser.add_argument("--out", default="audio", help="Output directory (for --scenes) or file (for --sfx)")
    parser.add_argument("--voice", default=None, help=f"ElevenLabs voice_id (default {DEFAULT_VOICE_ID})")
    parser.add_argument("--model", default=DEFAULT_MODEL_ID, help="ElevenLabs model_id")
    parser.add_argument("--lang", default="pt", help="Language code (default pt)")
    parser.add_argument("--lead-in", type=float, default=0.15, help="Initial silence before first word (s)")
    parser.add_argument("--gap", type=float, default=0.25, help="Pause between scenes (s)")
    parser.add_argument("--tail-out", type=float, default=0.8, help="Trailing silence after last scene (s)")
    parser.add_argument("--sfx", help="Generate a sound effect from prompt instead of TTS")
    parser.add_argument("--duration", type=float, default=1.5, help="SFX duration in seconds (0.5-22)")
    parser.add_argument("--list-voices", action="store_true", help="List voices available on API key")
    args = parser.parse_args()

    load_env_files(args.env)
    api_key = require_api_key()

    if args.list_voices:
        list_voices(api_key)
    elif args.sfx:
        run_sfx(args.sfx, args.duration, args.out, api_key)
    elif args.scenes:
        run_scenes(args, api_key)
    else:
        parser.error("Informe --scenes, --sfx ou --list-voices")


if __name__ == "__main__":
    main()
