"""Narração completa no ElevenLabs (voz Fabio Souza = base da Voice1-Claudio).
- configurações de voz por mood (as mesmas dos perfis oficiais do Claudio)
- previous_text/next_text entre cenas: entonação e fluidez contínuas
- dicas fonéticas só no texto enviado (EL_HINTS, 1 palavra -> 1 palavra); legenda usa o texto original
- timestamps reais por palavra -> timeline.json, words.json, subtitles.ass, narration_full.wav
Uso: python eleven_narracao.py [ids,separados] [--force]"""
import base64, json, re, subprocess, sys, urllib.error, urllib.request
from pathlib import Path

import os
sys.path.insert(0, os.path.expanduser(r"~\.claude\skills\short-3d-narrado\scripts"))
import elevenlabs_tts as el  # noqa: E402

BASE = Path(__file__).parent
OUT = BASE / "audio_el"; OUT.mkdir(exist_ok=True)
VOICE_ID = "17ala2THZ6YghHimBcQ5"
MODEL = "eleven_multilingual_v2"
SETTINGS = {
    "padrao":   {"stability": 0.38, "similarity_boost": 0.86, "style": 0.58, "use_speaker_boost": True},
    "surpresa": {"stability": 0.26, "similarity_boost": 0.85, "style": 0.82, "use_speaker_boost": True},
    "suspense": {"stability": 0.42, "similarity_boost": 0.86, "style": 0.52, "use_speaker_boost": True},
    "duvida":   {"stability": 0.32, "similarity_boost": 0.86, "style": 0.68, "use_speaker_boost": True},
    "intenso":  {"stability": 0.28, "similarity_boost": 0.85, "style": 0.80, "use_speaker_boost": True},
    "calmo":    {"stability": 0.48, "similarity_boost": 0.86, "style": 0.40, "use_speaker_boost": True},
    "epico":    {"stability": 0.38, "similarity_boost": 0.86, "style": 0.66, "use_speaker_boost": True},
}
# pronúncia aprovada pelo usuário (03/12/2026)
EL_HINTS = [
    (r"\bBrawn\b", "Bráun"),
    (r"\bBarrichello\b", "Barriquélo"),
    (r"\bMercedes\b", "Mercêdes"),
    (r"\bHonda\b", "Rônda"),
    (r"\bFIA\b", "Fía"),
    (r"\bKERS\b", "Kérs"),
    (r"\bVirgin\b", "Vírdjin"),
    # Gilles Villeneuve: SEM dica (o usuário aprovou a pronúncia do vídeo c1ShQXvzGJo; a grafia original é a mais próxima)
    (r"\bArnoux\b", "Arnú"),
    (r"\bRené\b", "Renê"),
    (r"\bJabouille\b", "Jabuí"),
    (r"\bRenault\b", "Renô"),
    # Lauda 1976
    # Niki e Hunt: grafia original (é a que está no vídeo; o usuário não pediu mudança)
    (r"\bNürburgring\b", "Núrburgring"),  # aprovada pelo usuário em 03/12 (versão C)
    # Spygate 2007 (a conferir no pente fino)
    (r"\bRäikkönen\b", "Ráikonen"),
    (r"\bKimi\b", "Kími"),
    (r"\bStepney\b", "Stépni"),
    (r"\bCoughlan\b", "Cóglan"),
    (r"\bWoking\b", "Uôkin"),
    (r"\bSpygate\b", "Spáigueit"),
    # Grosjean 2020
    (r"\bRomain\b", "Romã"),
    (r"\bGrosjean\b", "Grojã"),
    (r"\bKvyat\b", "Kviát"),
    (r"\bHaas\b", "Rás"),
]
LEAD_IN, GAP, TAIL = 0.15, 0.25, 0.8


def hint(t):
    for p, r in EL_HINTS:
        t = re.sub(p, r, t)
    return t


def synth(sc, prev_t, next_t, key):
    mp3 = OUT / f"{sc['id']}.mp3"
    js = OUT / f"{sc['id']}.json"
    if mp3.exists() and js.exists() and "--force" not in sys.argv:
        return mp3, json.loads(js.read_text(encoding="utf-8"))
    body = {"text": hint(sc.get("el_text") or sc["text"]), "model_id": MODEL, "language_code": "pt",
            "voice_settings": SETTINGS[sc["mood"]], "seed": int(sc.get("el_seed", 21))}
    if prev_t:
        body["previous_text"] = hint(prev_t)
    if next_t:
        body["next_text"] = hint(next_t)
    try:
        data = el.post_json(f"https://api.elevenlabs.io/v1/text-to-speech/{VOICE_ID}/with-timestamps", body)
    except RuntimeError as e:
        sys.exit(f"{e} em {sc['id']}")
    mp3.write_bytes(base64.b64decode(data["audio_base64"]))
    words = el.alignment_to_words(data.get("alignment") or data.get("normalized_alignment") or {})
    js.write_text(json.dumps(words, ensure_ascii=False), encoding="utf-8")
    return mp3, words


def dur(f):
    return float(subprocess.run(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", str(f)],
                                capture_output=True, text=True).stdout)


def main():
    el.load_env_files()
    key = el.require_api_key()
    scenes = json.loads((BASE / "scenes.json").read_text(encoding="utf-8"))["scenes"]
    only = set(sys.argv[1].split(",")) if len(sys.argv) > 1 and not sys.argv[1].startswith("--") else None
    if only:  # regerar só essas cenas
        for i in [i for i, s in enumerate(scenes) if s["id"] in only]:
            for ext in (".mp3", ".json"):
                (OUT / f"{scenes[i]['id']}{ext}").unlink(missing_ok=True)

    timeline, flat, inputs, filt = [], [], [], []
    t, wc = LEAD_IN, 0
    for i, sc in enumerate(scenes):
        prev_t = scenes[i - 1]["text"] if i > 0 else None
        next_t = scenes[i + 1]["text"] if i + 1 < len(scenes) else None
        mp3, words = synth(sc, prev_t, next_t, key)
        d = dur(mp3)
        orig = sc["text"].split()
        if len(orig) != len(words):  # junta "Gê Pê" -> "GP" (dica fonética de 2 palavras)
            mw = []
            for w in words:
                if mw and mw[-1]["text"] == "Gê" and w["text"].startswith("Pê"):
                    mw[-1] = {"text": "GP" + w["text"][2:], "offset": mw[-1]["offset"], "duration": w["offset"] + w["duration"] - mw[-1]["offset"]}
                else:
                    mw.append(w)
            words = mw
        if len(orig) != len(words):  # mantém a grafia original na legenda
            print(f"  aviso {sc['id']}: {len(orig)} palavras x {len(words)} do alinhamento", flush=True)
        sw = []
        for k, w in enumerate(words):
            txt = orig[k] if len(orig) == len(words) else w["text"]
            item = {"id": f"w{wc}", "text": txt, "start": round(t + w["offset"], 3), "end": round(t + w["offset"] + w["duration"], 3)}
            wc += 1; sw.append(item); flat.append(item)
        g = float(sc.get("gap", GAP))
        timeline.append({"id": sc["id"], "text": sc["text"], "mood": sc["mood"], "audio_file": str(mp3), "start": round(t, 3),
                         "speech_duration": round(d, 3), "duration": round(d + g, 3), "end": round(t + d + g, 3), "words": sw})
        inputs += ["-i", str(mp3)]
        ms = int(round(t * 1000))
        filt.append(f"[{i}:a]adelay={ms}|{ms}[a{i}]")
        t += d + g
        print(f"[{i + 1}/{len(scenes)}] {sc['id']} {d:.2f}s", flush=True)

    total = round(t + TAIL, 3)
    a = BASE / "audio"; a.mkdir(exist_ok=True)
    fc = ";".join(filt) + f";{''.join(f'[a{i}]' for i in range(len(scenes)))}amix=inputs={len(scenes)}:duration=longest:normalize=0," \
         f"highpass=f=75,acompressor=threshold=-18dB:ratio=2.2:attack=15:release=180:makeup=1.5,apad=whole_dur={total}[out]"
    subprocess.run(["ffmpeg", "-v", "error", "-y", *inputs, "-filter_complex", fc, "-map", "[out]", "-ar", "48000", "-ac", "2",
                    str(a / "narration_full.wav")], check=True)
    (a / "timeline.json").write_text(json.dumps({"total_duration": total, "scenes": timeline}, ensure_ascii=False, indent=2), encoding="utf-8")
    (a / "words.json").write_text(json.dumps(flat, ensure_ascii=False, indent=2), encoding="utf-8")
    el.build_short_ass(flat, str(a / "subtitles.ass"))
    print(f"OK {total:.2f}s -> audio/narration_full.wav")


if __name__ == "__main__":
    main()
