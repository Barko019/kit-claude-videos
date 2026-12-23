#!/usr/bin/env python3
"""Voice1-Claudio — Gerador local de narração com 7 entonações de estúdio,
detecção automática de emoção (--mood auto), verbalização de números/anos em PT-BR
e dicionário fonético global de automobilismo/F1.

Roda 100% local via D:\\Cloude\\clonador-de-voz (KoboldCpp + Qwen3-TTS em GPU/CPU),
compatível com pipelines de vídeo (short-3d-narrado, editor-de-video, etc.).

Entonações (moods) disponíveis:
  - padrao   : narração principal dinâmica e articulada
  - surpresa : choque, espanto, revelação inesperada
  - suspense : mistério, bastidores, tensão crescente
  - duvida   : perguntas retóricas, questionamento, polêmica
  - intenso  : clímax de ação, urgência, viradas
  - calmo    : explicação técnica, contexto histórico e didática
  - epico    : fechamento grandioso, legado e homenagem
  - auto     : escolhe automaticamente o mood ideal para cada cena/frase

Uso:
  python voice1_claudio.py --text "Será que foi mesmo um acidente?" --mood auto --out teste.mp3
  python voice1_claudio.py --scenes scenes.json --out audio/
  python voice1_claudio.py --list-voices
"""
from __future__ import annotations

import argparse
import json
import os
import re
import shutil
import subprocess
import sys
import time
import urllib.error
import urllib.request
from pathlib import Path

SKILL_DIR = Path(__file__).resolve().parent.parent
ASSETS_DIR = SKILL_DIR / "assets"

CLONER_DIR = Path(os.environ.get("CLONADOR_DIR", r"D:\Cloude\clonador-de-voz"))
CLONER_URL = os.environ.get("CLONADOR_URL", "http://127.0.0.1:8770").rstrip("/")
DEFAULT_MODEL = "qwen3-tts-1.7b-base-q8.gguf"

MOOD_PRESETS: dict[str, dict] = {
    "padrao": {"voice": "Voice1-Claudio_padrao.wav", "temperature": 0.42},
    "surpresa": {"voice": "Voice1-Claudio_surpresa.wav", "temperature": 0.52},
    "suspense": {"voice": "Voice1-Claudio_suspense.wav", "temperature": 0.40},
    "duvida": {"voice": "Voice1-Claudio_duvida.wav", "temperature": 0.46},
    "intenso": {"voice": "Voice1-Claudio_intenso.wav", "temperature": 0.50},
    "calmo": {"voice": "Voice1-Claudio_calmo.wav", "temperature": 0.38},
    "epico": {"voice": "Voice1-Claudio_epico.wav", "temperature": 0.44},
}
# Aliases para compatibilidade com roteiros anteriores
MOOD_ALIASES = {"studio": "padrao", "neutro": "padrao", "choque": "surpresa", "misterio": "suspense", "pergunta": "duvida"}

# Dicionário fonético global aplicado APENAS ao texto enviado ao Qwen3-TTS
# (mantém a grafia oficial correta nas legendas, words.json e timeline.json).
PRONUNCIAS_GLOBAL: list[tuple[str, str]] = [
    # Pilotos & figuras históricas
    (r"\bJuan\s+Manuel\s+Fangio\b", "Ruan Manuel Fângio"),
    (r"\bFangio\b", "Fângio"),
    (r"\bLewis\s+Hamilton\b", "Liúis Rrémilton"),
    (r"\bHamilton\b", "Rrémilton"),
    (r"\bMichael\s+Schumacher\b", "Máicol Chumáquer"),
    (r"\bRascasse\b", "Rascáss"),
    (r"\bSchumacher\b", "Chumáquer"),
    (r"\bMichael\b", "Máicol"),
    (r"\bRubens\s+Barrichello\b", "Rúbens Barriquélo"),
    (r"\bBarrichello\b", "Barriquélo"),
    (r"\bRoss\s+Brawn\b", "Ross Bráun"),
    (r"\bBrawn\b", "Bráun"),
    (r"\bMika\s+Häkkinen\b", "Míca Ráquinen"),
    (r"\bHäkkinen\b", "Ráquinen"),
    (r"\bHakkinen\b", "Ráquinen"),
    (r"\bKimi\s+Räikkönen\b", "Quími Ráiconen"),
    (r"\bRäikkönen\b", "Ráiconen"),
    (r"\bRaikkonen\b", "Ráiconen"),
    (r"\bMax\s+Verstappen\b", "Mács Verstápen"),
    (r"\bVerstappen\b", "Verstápen"),
    (r"\bCharles\s+Leclerc\b", "Chárles Leclérque"),
    (r"\bLeclerc\b", "Leclérque"),
    (r"\bGeorge\s+Russell\b", "Djórdji Russell"),
    (r"\bSakhir\b", "Sakír"),
    (r"\bBottas\b", "Bótas"),
    (r"\bpit\s+stop\b", "pit stóp"),
    (r"\bLando\s+Norris\b", "Lândo Nórris"),
    (r"\bNorris\b", "Nórris"),
    (r"\bOscar\s+Piastri\b", "Óscar Piástri"),
    (r"\bPiastri\b", "Piástri"),
    (r"\bJean-Marie\s+Balestre\b", "Jãn Marí Baléstre"),  # 22/12/2026: comparado com narrações brasileiras reais (MFCC+DTW)
    (r"\bBalestre\b", "Baléstre"),
    (r"\bAlessandro\s+Nannini\b", "Alessândro Naníni"),
    (r"\bNannini\b", "Naníni"),
    (r"\bAlain\s+Prost\b", "Alãn Próst"),
    (r"\bProst\b", "Próst"),
    (r"\bGerhard\s+Berger\b", "Guérrard Bérguer"),
    (r"\bBerger\b", "Bérguer"),
    (r"\bMichele\s+Alboreto\b", "Miquéle Alborêto"),
    (r"\bAlboreto\b", "Alborêto"),
    (r"\bRon\s+Dennis\b", "Rón Dénis"),
    (r"\bPortier\b", "Portiér"),
    (r"\bSainte-D[ée]vote\b", "Sânt Devóti"),
    (r"\bAyrton\b", "Áirton"),
    (r"\bMP\b", "Eme Pê"),
    (r"\bNiki\s+Lauda\b", "Níqui Láuda"),
    (r"\bJames\s+Hunt\b", "Djêimes Rânti"),
    (r"\bGilles\s+Villeneuve\b", "Jíles Vilenêve"),
    (r"\bVilleneuve\b", "Vilenêve"),
    (r"\bNigel\s+Mansell\b", "Náidjel Mânsel"),
    (r"\bMansell\b", "Mânsel"),
    (r"\bJenson\s+Button\b", "Djênson Bâton"),
    (r"\bSebastian\s+Vettel\b", "Sebástian Vétel"),
    (r"\bVettel\b", "Vétel"),
    (r"\bNico\s+Rosberg\b", "Níco Rosbérgui"),
    (r"\bRosberg\b", "Rosbérgui"),
    (r"\bStirling\s+Moss\b", "Estírling Mós"),
    (r"\bJackie\s+Stewart\b", "Djéqui Estíuart"),
    (r"\bJim\s+Clark\b", "Djím Clárque"),
    (r"\bGraham\s+Hill\b", "Grêiam Rríl"),
    (r"\bDamon\s+Hill\b", "Dêimon Rríl"),
    (r"\bJacques\s+Villeneuve\b", "Jác Vilenêve"),
    (r"\bHill\b", "Rríl"),
    (r"\bArrows\b", "Érrôus"),
    (r"\bHungaroring\b", "Ungarorín"),
    (r"\bOlivier\s+Panis\b", "Olivié Panís"),
    (r"\bPanis\b", "Panís"),
    (r"\bIrvine\b", "Ârvain"),
    (r"\bFrentzen\b", "Frêntsen"),
    (r"\bAlesi\b", "Alézi"),
    (r"\bCoulthard\b", "Cúltard"),
    (r"\bLigier\b", "Lijiê"),
    (r"\bLoews\b", "Lôus"),
    (r"\bJack\s+Brabham\b", "Djéque Brábam"),
    (r"\bDaniel\s+Ricciardo\b", "Daniel Ricárdo"),
    (r"\bRicciardo\b", "Ricárdo"),
    (r"\bToto\s+Wolff\b", "Tóto Uólf"),
    (r"\bAlonso\b", "Alônsso"),
    (r"\bToto\b", "Tóto"),
    (r"\bWolff\b", "Uólf"),
    (r"\bMichael\s+Masi\b", "Máicol Mási"),
    (r"\bMasi\b", "Mási"),
    (r"\bNicholas\s+Latifi\b", "Nícolas Latífi"),
    (r"\bLatifi\b", "Latífi"),
    (r"\bSergio\s+P[ée]rez\b", "Sérgio Pérez"),
    (r"\bLewis\b", "Liúis"),
    (r"\bMax\b", "Mács"),
    (r"\bAbu\s+Dhabi\b", "Abu Dábi"),
    (r"\bYas\s+Marina\b", "Iás Marína"),
    (r"\bCopse\b", "Cóps"),
    (r"\bChristian\s+Horner\b", "Crístian Rórner"),
    (r"\bAdrian\s+Newey\b", "Êidrian Níui"),
    (r"\bNewey\b", "Níui"),
    (r"\bJean\s+Todt\b", "Jãn Tóti"),
    (r"\bBernie\s+Ecclestone\b", "Bérni Éclestône"),
    (r"\bEcclestone\b", "Éclestône"),
    (r"\bOliver\s+Bearman\b", "Óliver Bérman"),
    (r"\bKimi\s+Antonelli\b", "Quími Antonéli"),
    (r"\bButton\b", "Bâton"),
    (r"\bNick\s+Fry\b", "Níque Frái"),
    (r"\bRichard\s+Branson\b", "Rítchard Brânson"),
    (r"\bBranson\b", "Brânson"),
    # Circuitos & curvas icônicas
    (r"\bBrackley\b", "Bréquli"),
    (r"\bMelbourne\b", "Mélburn"),
    (r"\bNürburgring\b", "Nírburg-ring"),
    (r"\bNurburgring\b", "Nírburg-ring"),
    (r"\bNordschleife\b", "Nórd-chláife"),
    (r"\bSilverstone\b", "Sílverstône"),
    (r"\bSpa[-\s]Francorchamps\b", "Espá Francorchân"),
    (r"\bZandvoort\b", "Zândvort"),
    (r"\bHockenheim\b", "Róquen-ráim"),
    (r"\bHungaroring\b", "Rúngaroring"),
    (r"\bSpielberg\b", "Chpílberg"),
    (r"\bJeddah\b", "Djédá"),
    (r"\bBahrain\b", "Barêin"),
    (r"\bKyalami\b", "Quiálami"),
    (r"\bEau\s+Rouge\b", "Ô Rûje"),
    (r"\bRaidillon\b", "Raidilôn"),
    (r"\bImola\b", "Ímola"),
    # Equipes & marcas
    (r"\bFerraris\b", "Ferráris"),
    (r"\bFerrari\b", "Ferrári"),
    (r"\bMaseratis\b", "Mazerátis"),
    (r"\bMaserati\b", "Mazeráti"),
    (r"\bMcLarens\b", "Maquilárens"),
    (r"\bMcLaren\b", "Maquiláren"),
    (r"\bMercedes\b", "Mercêdes"),
    (r"\bRed\s+Bull\b", "Réd Búl"),
    (r"\bWilliams\b", "Uíliams"),
    (r"\bAston\s+Martin\b", "Áston Mártin"),
    (r"\bAlpine\b", "Alpíne"),
    (r"\bHaas\b", "Ráss"),
    (r"\bRomain\b", "Romã"),
    (r"\bGrosjean\b", "Grojã"),
    (r"\bKvyat\b", "Kvi-át"),  # gabarito Thiago 05/12/2026: Kvi-át seed 21 foi o mais parecido
    (r"\bSauber\b", "Sáuber"),
    (r"\bBrawn\s+GP\b", "Bráun Gê Pê"),
    (r"\bBenetton\b", "Benetôn"),
    (r"\bTyrrell\b", "Tírrel"),
    (r"\bBrabham\b", "Brábam"),
    (r"\bBT\s+quarenta\s+e\s+seis\s+B\b", "bê tê quarenta e seis bê"),
    (r"\bBT\b", "bê tê"),
    (r"\bdois\s+J\b", "dois jóta"),
    (r"\bT\s+cinquenta\b", "tê cinquenta"),
    (r"\bGordon\s+Murray\b", "Górdon Mârrei"),
    (r"\bMurray\b", "Mârrei"),
    (r"\bMario\s+Andretti\b", "Mário Andréti"),
    (r"\bAndretti\b", "Andréti"),
    (r"\bRonnie\s+Peterson\b", "Rôni Pêterson"),
    (r"\bJohn\s+Watson\b", "Djón Uótson"),
    (r"\bWatson\b", "Uótson"),
    (r"\bRiccardo\s+Patrese\b", "Ricárdo Patrêze"),
    (r"\bColin\s+Chapman\b", "Cólin Tchápman"),
    (r"\bChapman\b", "Tchápman"),
    (r"\bAnderstorp\b", "Ánderstórp"),
    (r"\bChaparral\b", "Chaparrál"),
    (r"\bCosworth\b", "Cósuort"),
    (r"\bBridgestone\b", "Brídjestône"),
    (r"\bMichelin\b", "Michelãn"),
    (r"\bPetronas\b", "Petrônas"),
    (r"\bVirgin\b", "Vírdjin"),
    (r"\bHonda\b", "Rônda"),
    (r"\bmanagement\s+buyout\b", "mânedjment bái-áut"),
    (r"\bslicks\b", "eslíques"),
    (r"\bslick\b", "eslíque"),
    (r"\bAlém\s+do\s+Grid\b", "Além do Gríd"),
    # Termos técnicos & transmissão
    (r"\bpit[-\s]stops\b", "píti-estópis"),
    (r"\bpit[-\s]stop\b", "píti-estóp"),
    (r"\bpit\s+lane\b", "píti lêine"),
    (r"\bpit\s+wall\b", "píti uól"),
    (r"\bpaddock\b", "pédoque"),
    (r"\bSafety\s+Car\b", "Sêifti Car"),
    (r"\bpole\s+position\b", "pôle pozíchan"),
    (r"\bdownforce\b", "dáun-fórce"),
    (r"\bground\s+effect\b", "gráund efécti"),
    (r"\bundercut\b", "ânder-cât"),
    (r"\bovercut\b", "ôuver-cât"),
    (r"\bslipstream\b", "eslípi-estrím"),
    (r"\bporpoising\b", "pór-poizing"),
    (r"\bgraining\b", "grêining"),
    (r"\bblistering\b", "blístering"),
    (r"\bcockpit\b", "cóqui-píti"),
    (r"\bCrashgate\b", "Créch-guêite"),
    (r"\bSpygate\b", "Espái-guêite"),
    (r"\bDRS\b", "Dê Érre És"),
    (r"\bERS\b", "É Érre És"),
    (r"\bKERS\b", "Quérs"),
    (r"\bFórmula\s+1\b", "Fórmula Um"),
    (r"\bFormula\s+1\b", "Fórmula Um"),
    (r"\bF1\b", "Éfe Um"),
    (r"\bGP\b", "Gê Pê"),
    (r"\bFIA\b", "Fía"),
    (r"\bkm/h\b", "quilômetros por hora"),
    (r"\bmph\b", "milhas por hora"),
]

# Conversor leve de inteiros (0..2999) para português — garante leitura limpa de anos e números
_UNID = ["zero", "um", "dois", "três", "quatro", "cinco", "seis", "sete", "oito", "nove",
         "dez", "onze", "doze", "treze", "quatorze", "quinze", "dezesseis", "dezessete", "dezoito", "dezenove"]
_DEZ = ["", "", "vinte", "trinta", "quarenta", "cinquenta", "sessenta", "setenta", "oitenta", "noventa"]
_CENT = ["", "cento", "duzentos", "trezentos", "quatrocentos", "quinhentos", "seiscentos", "setecentos", "oitocentos", "novecentos"]


def int_to_pt(n: int) -> str:
    if n < 0:
        return "menos " + int_to_pt(-n)
    if n < 20:
        return _UNID[n]
    if n < 100:
        d, u = divmod(n, 10)
        return _DEZ[d] if u == 0 else f"{_DEZ[d]} e {_UNID[u]}"
    if n == 100:
        return "cem"
    if n < 1000:
        c, r = divmod(n, 100)
        return _CENT[c] if r == 0 else f"{_CENT[c]} e {int_to_pt(r)}"
    if n < 10000:
        m, r = divmod(n, 1000)
        pref = "mil" if m == 1 else f"{int_to_pt(m)} mil"
        if r == 0:
            return pref
        sep = " e " if (r < 100 or r % 100 == 0) else " "
        return f"{pref}{sep}{int_to_pt(r)}"
    return str(n)


def verbalize_numbers(text: str) -> str:
    # Percentuais ex: 46,15% -> quarenta e seis vírgula quinze por cento
    def _pct(m: re.Match) -> str:
        a = int_to_pt(int(m.group(1)))
        if m.group(2):
            b = int_to_pt(int(m.group(2)))
            return f"{a} vírgula {b} por cento"
        return f"{a} por cento"

    text = re.sub(r"\b(\d{1,3})(?:[,.](\d{1,2}))?%", _pct, text)
    # Multiplicadores ex: 5× ou 5x -> cinco vezes
    text = re.sub(r"\b(\d{1,2})\s*[×x]\b", lambda m: f"{int_to_pt(int(m.group(1)))} vezes", text)
    # Anos (1900..2099)
    text = re.sub(r"\b(19\d{2}|20\d{2})\b", lambda m: int_to_pt(int(m.group(1))), text)
    return text


def detect_mood(text: str, index: int = 0, total: int = 1) -> str:
    """Detecta automaticamente a entonação mais expressiva para a frase/cena."""
    low = text.lower()
    if "?" in text or any(k in low for k in ("será que", "por que", "por quê", "como assim", "qual o motivo", "será mesmo")):
        return "duvida"
    if any(k in low for k in ("não dá pra acreditar", "inacreditável", "absurdo", "ninguém esperava", "choque", "bomba", "explodiu", "espera aí", "surpreendente", "impossível")):
        return "surpresa"
    if any(k in low for k in ("bastidores", "segredo", "mistério", "silencioso", "escondia", "ninguém sabia", "por trás", "combinada", "suspeito", "...")):
        return "suspense"
    if index == total - 1 and total >= 3 and any(k in low for k in ("lenda", "mestre", "história", "eterno", "eterna", "recorde", "legado", "campeão", "campeões")):
        return "epico"
    if "!" in text or any(k in low for k in ("desastroso", "derrapando", "limite", "quebrou o recorde", "última volta", "penúltima volta", "ultrapassou", "bateu", "atenção")):
        return "intenso"
    if any(k in low for k in ("para entender", "naquela época", "regulamento", "engenharia", "funciona assim", "estratégia")):
        return "calmo"
    return "padrao"


# Nomes que só saem certos com referência mista do clonador (frases da ElevenLabs
# com o nome + referência do Claudio). A grafia fica original ("Russell").
# Russell: aprovado 14/12/2026 (seed 42). "Rrássel" e "Russel" foram reprovados.
VOZ_POR_NOME: list[tuple[str, str]] = [
    (r"\bRussell\b", "Claudio-russell.wav"),
]


def voz_por_nome(text: str) -> str | None:
    for pattern, voz in VOZ_POR_NOME:
        if re.search(pattern, text or "", flags=re.IGNORECASE):
            return voz
    return None


def prepare_tts_text(text: str) -> str:
    """Aplica dicionário fonético global + verbalização limpa de anos/percentuais."""
    out = verbalize_numbers(text.strip())
    for pattern, repl in PRONUNCIAS_GLOBAL:
        out = re.sub(pattern, repl, out, flags=re.IGNORECASE)
    return out


def _http_json(method: str, path: str, body: dict | None = None, timeout: int = 30) -> dict:
    data = json.dumps(body, ensure_ascii=False).encode("utf-8") if body is not None else None
    headers = {"Content-Type": "application/json; charset=utf-8"} if data is not None else {}
    req = urllib.request.Request(f"{CLONER_URL}{path}", data=data, headers=headers, method=method)
    try:
        with urllib.request.urlopen(req, timeout=timeout) as resp:
            return json.loads(resp.read().decode("utf-8"))
    except urllib.error.HTTPError as exc:
        detail = exc.read().decode("utf-8", errors="replace")
        raise RuntimeError(f"Erro HTTP {exc.code} em {path}: {detail}") from exc


def _server_alive() -> bool:
    try:
        return bool(_http_json("GET", "/api/status", timeout=2).get("ok"))
    except Exception:
        return False


def ensure_voice_asset(voice_filename: str) -> bool:
    """Garante que a amostra exista em D:\\Cloude\\clonador-de-voz\\vozes\\."""
    vozes_dir = CLONER_DIR / "vozes"
    vozes_dir.mkdir(parents=True, exist_ok=True)
    target_wav = vozes_dir / voice_filename
    if target_wav.exists():
        return False
    src_wav = ASSETS_DIR / voice_filename
    if not src_wav.exists():
        return False
    shutil.copy2(src_wav, target_wav)
    src_txt = src_wav.with_suffix(".txt")
    if src_txt.exists():
        shutil.copy2(src_txt, target_wav.with_suffix(".txt"))
    return True


def ensure_cloner_ready(mode: str = "gpu", model: str = DEFAULT_MODEL, force_restart: bool = False) -> dict:
    if not _server_alive():
        py = CLONER_DIR / ".venv" / "Scripts" / "pythonw.exe"
        if not py.exists():
            py = CLONER_DIR / ".venv" / "Scripts" / "python.exe"
        if not py.exists():
            py = Path(sys.executable)
        app_py = CLONER_DIR / "app.py"
        if not app_py.exists():
            raise RuntimeError(f"Clonador não encontrado em {app_py}")

        creationflags = 0
        if sys.platform == "win32":
            creationflags = (
                getattr(subprocess, "CREATE_NO_WINDOW", 0)
                | getattr(subprocess, "DETACHED_PROCESS", 0)
                | getattr(subprocess, "CREATE_NEW_PROCESS_GROUP", 0)
            )
        subprocess.Popen(
            [str(py), str(app_py)],
            cwd=str(CLONER_DIR),
            stdout=subprocess.DEVNULL,
            stderr=subprocess.DEVNULL,
            creationflags=creationflags,
        )
        for _ in range(40):
            time.sleep(0.3)
            if _server_alive():
                break
        if not _server_alive():
            raise RuntimeError(f"Servidor do clonador não respondeu em {CLONER_URL}")

    status = _http_json("GET", "/api/status", timeout=5)
    if force_restart and status.get("engine_status") == "ready":
        _http_json("POST", "/api/engine/stop", {}, timeout=10)
        time.sleep(0.4)
        status = _http_json("GET", "/api/status", timeout=5)

    if status.get("engine_status") != "ready":
        print(f"Iniciando motor KoboldCpp ({mode.upper()})...", flush=True)
        _http_json("POST", "/api/engine/start", {"mode": mode, "model": model}, timeout=90)
        for _ in range(60):
            status = _http_json("GET", "/api/status", timeout=5)
            st = status.get("engine_status")
            if st == "ready":
                break
            if st == "error":
                raise RuntimeError(f"Erro no motor KoboldCpp: {status.get('engine_error')}")
            time.sleep(1.0)
    if status.get("engine_status") != "ready":
        raise RuntimeError("Motor KoboldCpp não ficou pronto a tempo.")
    return status


def ffprobe_duration(path: Path) -> float:
    out = subprocess.check_output(
        [
            "ffprobe",
            "-v",
            "error",
            "-show_entries",
            "format=duration",
            "-of",
            "default=noprint_wrappers=1:nokey=1",
            str(path),
        ],
        text=True,
    ).strip()
    return float(out)


def estimate_word_timings(text: str, duration: float) -> list[dict]:
    tokens = [t for t in re.findall(r"\S+", text.strip()) if t]
    if not tokens:
        return []
    weights = []
    for tok in tokens:
        alnum = len(re.sub(r"[^\w]", "", tok))
        w = max(2, alnum)
        if tok[-1:] in ".!?…":
            w += 3.2
        elif tok[-1:] in ",;:":
            w += 1.6
        weights.append(float(w))
    total_w = sum(weights) or 1.0
    words = []
    cur = 0.0
    for tok, w in zip(tokens, weights):
        seg = (w / total_w) * duration
        pause = 0.0
        if tok[-1:] in ".!?…":
            pause = min(0.18, seg * 0.25)
        elif tok[-1:] in ",;:":
            pause = min(0.09, seg * 0.15)
        w_dur = max(0.05, seg - pause)
        words.append({"text": tok, "offset": cur, "duration": w_dur})
        cur += seg
    return words


def fmt_ass_time(sec: float) -> str:
    h = int(sec // 3600)
    m = int((sec % 3600) // 60)
    s = int(sec % 60)
    cs = min(99, int(round((sec - int(sec)) * 100)))
    return f"{h}:{m:02d}:{s:02d}.{cs:02d}"


def build_short_ass(words: list[dict], out_path: Path, max_words: int = 3) -> None:
    groups: list[list[dict]] = []
    cur: list[dict] = []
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
        "Style: Default,Montserrat ExtraBold,74,&H00FFFFFF,&H0000E5FF,&H00000000,&H96000000,"
        "-1,0,0,0,100,100,0,0,1,8,3,2,70,70,520,1\n\n"
        "[Events]\n"
        "Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text\n"
    )
    lines = [header]
    for idx, grp in enumerate(groups):
        start = grp[0]["start"]
        end = grp[-1]["end"]
        if idx + 1 < len(groups):
            end = min(end + 0.06, groups[idx + 1][0]["start"])
        text = " ".join(x["text"] for x in grp).upper()
        lines.append(f"Dialogue: 0,{fmt_ass_time(start)},{fmt_ass_time(end)},Default,,0,0,0,,{text}\n")
    out_path.write_text("".join(lines), encoding="utf-8")


def resolve_mood_voice_temp(
    mood: str | None,
    text: str,
    explicit_voice: str | None,
    explicit_temp: float | None,
    index: int = 0,
    total: int = 1,
) -> tuple[str, str, float]:
    m = (mood or "auto").lower()
    if m == "auto":
        m = detect_mood(text, index=index, total=total)
    m = MOOD_ALIASES.get(m, m)
    if m not in MOOD_PRESETS:
        m = "padrao"
    preset = MOOD_PRESETS[m]
    voice = explicit_voice or voz_por_nome(text) or preset["voice"]
    if not voice.endswith(".wav"):
        voice = f"{voice}.wav"
    temp = explicit_temp if explicit_temp is not None else preset["temperature"]
    return m, voice, float(temp)


def synth_text(
    text: str,
    dest_path: Path,
    *,
    voice: str,
    language: str,
    temperature: float,
    seed: int,
    apply_phonetics: bool = True,
) -> tuple[Path, float]:
    tts_input = prepare_tts_text(text) if apply_phonetics else text.strip()
    fmt = "wav" if dest_path.suffix.lower() == ".wav" else "mp3"
    res = _http_json(
        "POST",
        "/api/generate",
        {
            "voice": voice,
            "text": tts_input,
            "language": language,
            "temperature": temperature,
            "seed": seed,
            "format": fmt,
        },
        timeout=300,
    )
    if not res.get("ok"):
        raise RuntimeError(res.get("error", "Falha na geração de voz"))
    generated = Path(res["output"]["path"])
    dest_path.parent.mkdir(parents=True, exist_ok=True)
    shutil.copy2(generated, dest_path)
    dur = ffprobe_duration(dest_path)
    return dest_path, dur


def run_scenes(args: argparse.Namespace) -> None:
    raw = json.loads(Path(args.scenes).read_text(encoding="utf-8"))
    scenes = raw["scenes"] if isinstance(raw, dict) else raw
    out_dir = Path(args.out)
    out_dir.mkdir(parents=True, exist_ok=True)

    timeline = []
    flat_words = []
    current_t = args.lead_in
    concat_inputs: list[str] = []
    filter_parts: list[str] = []
    w_counter = 0

    for idx, scene in enumerate(scenes):
        scene_id = str(scene["id"])
        sc_mood, sc_voice, sc_temp = resolve_mood_voice_temp(
            scene.get("mood") or args.mood,
            scene["text"],
            scene.get("voice") or args.voice,
            float(scene["temperature"]) if "temperature" in scene else args.temperature,
            index=idx,
            total=len(scenes),
        )
        print(
            f"[{idx + 1}/{len(scenes)}] Voice1-Claudio '{scene_id}' (mood={sc_mood}, voz={sc_voice}, temp={sc_temp})...",
            flush=True,
        )

        has_manual_tts = bool(scene.get("tts_text"))
        spoken_text = scene["tts_text"] if has_manual_tts else scene["text"]

        mp3_path = out_dir / f"{scene_id}.mp3"
        _, dur = synth_text(
            spoken_text,
            mp3_path,
            voice=sc_voice,
            language=args.lang,
            temperature=sc_temp,
            seed=int(scene.get("seed", args.seed)),
            apply_phonetics=(not has_manual_tts and not args.raw_text),
        )

        start_t = current_t
        end_t = start_t + dur
        scene_gap = float(scene.get("gap", args.gap))
        scene_words = []
        for w in estimate_word_timings(scene["text"], dur):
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
                "id": scene_id,
                "title": scene.get("title", scene_id),
                "text": scene["text"],
                "mood": sc_mood,
                "voice": sc_voice,
                "audio_file": str(mp3_path),
                "start": round(start_t, 3),
                "speech_duration": round(dur, 3),
                "duration": round(dur + scene_gap, 3),
                "end": round(end_t + scene_gap, 3),
                "words": scene_words,
            }
        )
        concat_inputs.extend(["-i", str(mp3_path)])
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
    narration_wav = out_dir / "narration_full.wav"
    subprocess.run(
        [
            "ffmpeg",
            "-y",
            "-loglevel",
            "error",
            *concat_inputs,
            "-filter_complex",
            filter_complex,
            "-map",
            "[out]",
            "-ar",
            "48000",
            "-ac",
            "2",
            str(narration_wav),
        ],
        check=True,
    )

    timeline_path = out_dir / "timeline.json"
    words_path = out_dir / "words.json"
    ass_path = out_dir / "subtitles.ass"
    timeline_path.write_text(
        json.dumps({"total_duration": total_duration, "scenes": timeline}, ensure_ascii=False, indent=2),
        encoding="utf-8",
    )
    words_path.write_text(json.dumps(flat_words, ensure_ascii=False, indent=2), encoding="utf-8")
    build_short_ass(flat_words, ass_path)
    print(f"OK: {total_duration:.2f}s -> {narration_wav}, {timeline_path}, {words_path}, {ass_path}")


def main() -> None:
    parser = argparse.ArgumentParser(description="Voice1-Claudio — narração local com 7 entonações + fonética global")
    parser.add_argument("--text", help="Texto único para gerar em um arquivo de áudio")
    parser.add_argument("--scenes", help="JSON com lista de cenas [{id, text, mood?, tts_text?, gap?, voice?}]")
    parser.add_argument("--out", default="audio", help="Pasta de saída (para --scenes) ou arquivo .mp3/.wav (para --text)")
    parser.add_argument(
        "--mood",
        choices=("auto", "padrao", "surpresa", "suspense", "duvida", "intenso", "calmo", "epico", "studio"),
        default="auto",
        help="Entonação da Voice1-Claudio (padrão: auto)",
    )
    parser.add_argument("--voice", default=None, help="Override manual de voz cadastrada no clonador")
    parser.add_argument("--lang", default="portuguese", help="Idioma (padrão: portuguese)")
    parser.add_argument("--temperature", type=float, default=None, help="Temperatura 0.05–1.0 (padrão depende do mood)")
    parser.add_argument("--seed", type=int, default=21, help="Seed para consistência vocal (padrão: 21)")
    parser.add_argument("--mode", choices=("gpu", "cpu"), default="gpu", help="Modo KoboldCpp (padrão: gpu)")
    parser.add_argument("--raw-text", action="store_true", help="Desativa o dicionário fonético automático")
    parser.add_argument("--lead-in", type=float, default=0.15, help="Silêncio inicial em segundos (padrão: 0.15)")
    parser.add_argument("--gap", type=float, default=0.25, help="Pausa entre cenas em segundos (padrão: 0.25)")
    parser.add_argument("--tail-out", type=float, default=0.8, help="Silêncio final em segundos (padrão: 0.8)")
    parser.add_argument("--list-voices", action="store_true", help="Lista vozes cadastradas no clonador local")
    args = parser.parse_args()

    copied_any = False
    for preset in MOOD_PRESETS.values():
        if ensure_voice_asset(preset["voice"]):
            copied_any = True
    if args.voice:
        v = args.voice if args.voice.endswith(".wav") else f"{args.voice}.wav"
        if ensure_voice_asset(v):
            copied_any = True

    status = ensure_cloner_ready(mode=args.mode, force_restart=copied_any)

    if args.list_voices:
        for v in status.get("voices", []):
            print(f"{v['filename']} | {v['duration_s']}s | {v.get('reference_text', '')[:70]}")
        return

    if args.text:
        mood, voice, temp = resolve_mood_voice_temp(args.mood, args.text, args.voice, args.temperature)
        out_file = Path(args.out)
        if out_file.suffix.lower() not in (".mp3", ".wav"):
            out_file = out_file / "narracao.mp3"
        dest, dur = synth_text(
            args.text,
            out_file,
            voice=voice,
            language=args.lang,
            temperature=temp,
            seed=args.seed,
            apply_phonetics=(not args.raw_text),
        )
        print(f"OK [{mood}]: {dest} ({dur:.2f}s)")
    elif args.scenes:
        run_scenes(args)
    else:
        parser.error("Informe --text, --scenes ou --list-voices")


if __name__ == "__main__":
    main()
