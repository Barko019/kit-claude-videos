"""f1_audio_kit.py - SFX de F1 realista so com numpy + scipy + ffmpeg (sem pip extra).

Funcoes:
  load(path)                      -> (mono float32, sr)  (qualquer formato, via ffmpeg)
  save(path, x, sr)               -> wav 16-bit (mono ou estereo [N,2])
  engine_synth(rpm, era, sr)      -> ronco procedural a partir de curva de RPM (por era)
  rpm_curve(...)                  -> curva de RPM com trocas de marcha (sobe/cai)
  sample_engine(sample, rpm, ...) -> toca um sample real (loop) seguindo a curva de RPM
  passby(src, sr, ...)            -> passagem com Doppler real + 1/r + pan + ar + arquibancada
  stadium_reverb(st, sr, ...)     -> reverb de arquibancada (IR sintetica, convolucao)
  onboard(src, sr)                -> "camera onboard": abafado, vibracao, perto
  master_voice(in, out)           -> voz: HPF, EQ, de-ess, compressor, -14 LUFS / -1 dBTP (ffmpeg)

Teste: python f1_audio_kit.py demo <sample.mp3> <pasta_saida>
"""
import subprocess, sys, os
import numpy as np
from scipy import signal
from scipy.io import wavfile

SR = 48000

# ---------------------------------------------------------------- IO
def load(path, sr=SR):
    raw = subprocess.run(["ffmpeg", "-v", "error", "-i", path, "-ac", "1", "-ar", str(sr),
                          "-f", "f32le", "-"], capture_output=True, check=True).stdout
    return np.frombuffer(raw, np.float32).copy(), sr

def save(path, x, sr=SR, peak=0.89):
    x = np.asarray(x, np.float32)
    m = np.max(np.abs(x)) or 1.0
    if m > peak: x = x * (peak / m)
    wavfile.write(path, sr, (x * 32767).astype(np.int16))

# ---------------------------------------------------------------- RPM
def rpm_curve(dur, sr=SR, rpm_lo=11000, rpm_hi=18500, gears=5, shift_ms=40, start_rpm=None):
    """Aceleracao com trocas de marcha: sobe lento no fim de cada marcha, cai rapido na troca."""
    n = int(dur * sr); t = np.arange(n) / sr
    seg = dur / gears; rpm = np.empty(n, np.float32)
    for g in range(gears):
        a, b = int(g * seg * sr), int((g + 1) * seg * sr)
        u = np.linspace(0, 1, b - a)
        lo = (start_rpm or rpm_lo) if g == 0 else rpm_lo
        rpm[a:b] = lo + (rpm_hi - lo) * (1 - (1 - u) ** 1.6)  # curva de torque
    # suaviza a queda na troca (40 ms) para soar "corte de ignicao + engate"
    k = max(1, int(shift_ms / 1000 * sr)); rpm = np.convolve(rpm, np.ones(k) / k, "same")
    return rpm.astype(np.float32)

# Eras: cilindros, ordem de harmonicos, cor do ruido, "rasgado" (aspereza)
ERAS = {
    "dfv70":   dict(cyl=8,  rough=0.55, h=[1, .9, .5, .35, .25, .5, .15, .1], noise=0.10, bright=3500),  # Cosworth DFV V8 plano
    "turbo80": dict(cyl=6,  rough=0.35, h=[1, .7, .4, .2, .15, .1], noise=0.22, bright=2500, whistle=True),  # V6/4 turbo
    "v12_90":  dict(cyl=12, rough=0.20, h=[1, .8, .6, .5, .35, .3, .2, .15], noise=0.06, bright=7000),  # Ferrari V12
    "v10_00":  dict(cyl=10, rough=0.25, h=[1, .85, .55, .45, .3, .25, .18], noise=0.07, bright=6500),  # V10 19k rpm
    "v8_06":   dict(cyl=8,  rough=0.30, h=[1, .8, .5, .4, .3, .2, .12], noise=0.08, bright=5500),  # V8 2.4 18k
    "v6h_14":  dict(cyl=6,  rough=0.30, h=[1, .6, .35, .2, .12], noise=0.18, bright=3000, whistle=True),  # V6 turbo hibrido
}

def engine_synth(rpm, era="v10_00", sr=SR, seed=0):
    """Sintese 'pulse train' (fisicamente inspirada): f_disparo = rpm/60 * cil/2.
    Harmonicos + jitter de ciclo + ruido de escape modulado pelo disparo + filtro de escape."""
    p = ERAS[era]; rng = np.random.default_rng(seed)
    f0 = rpm / 60.0 * p["cyl"] / 2.0                      # frequencia de disparo
    jitter = 1 + p["rough"] * 0.012 * signal.lfilter([1], [1, -0.995], rng.standard_normal(len(rpm)))
    ph = 2 * np.pi * np.cumsum(f0 * jitter) / sr
    crank = 2 * np.pi * np.cumsum(rpm / 60.0) / sr        # sub-harmonico de virabrequim (aspereza)
    x = np.zeros(len(rpm))
    for k, a in enumerate(p["h"], 1):
        mask = (f0 * k) < sr / 2.2                         # evita aliasing
        x += a * mask * np.sin(k * ph + rng.uniform(0, 6.28))
    x += p["rough"] * 0.6 * np.sin(crank * 0.5) * np.sin(ph)  # irregularidade entre bancadas
    pulse = (0.5 + 0.5 * np.sin(ph)) ** 4                  # pulsos de escape
    x += p["noise"] * 3 * rng.standard_normal(len(rpm)) * pulse
    if p.get("whistle"):                                   # turbo: assobio que acompanha o rpm
        tw = 2 * np.pi * np.cumsum(np.clip(rpm * 0.45, 2000, 9000)) / sr
        x += 0.05 * np.sin(tw)
    # escape: passa-banda dinamico (fica mais brilhante com rpm)
    b, a = signal.butter(2, [60 / (sr / 2), min(p["bright"], sr / 2.3) / (sr / 2)], "band")
    x = signal.lfilter(b, a, x)
    x = np.tanh(2.2 * x / (np.std(x) * 3 + 1e-9))         # saturacao = "firmeza"
    return (x * 0.7).astype(np.float32)

def sample_engine(sample, rpm, sample_rpm=15000, sr=SR, grain=0.06):
    """Toca um sample real em loop, transpondo pela curva de RPM (granular com crossfade Hann).
    sample_rpm = rpm aproximado do sample (estimar de ouvido ou pela frequencia de disparo)."""
    ratio = np.asarray(rpm, np.float64) / sample_rpm
    pos = np.cumsum(ratio) % (len(sample) - 1)             # leitura com velocidade variavel
    g = int(grain * sr); hop = g // 2; win = np.hanning(g)
    out = np.zeros(len(rpm) + g); rng = np.random.default_rng(1)
    for s in range(0, len(rpm), hop):                      # dois fluxos sobrepostos evitam "fase"
        start = pos[s] + rng.uniform(-0.02, 0.02) * sr
        idx = (start + np.cumsum(ratio[s:s + g])) % (len(sample) - 1)
        seg = np.interp(idx, np.arange(len(sample)), sample)
        out[s:s + len(seg)] += seg * win[:len(seg)]
    return out[:len(rpm)].astype(np.float32)

# ---------------------------------------------------------------- espaco
def _synthetic_ir(sr, rt60=1.6, pre=0.03, width=0.6, seed=3):
    """IR estereo de arquibancada aberta: reflexoes iniciais esparsas + cauda difusa escura."""
    rng = np.random.default_rng(seed); n = int(rt60 * sr)
    t = np.arange(n) / sr; env = np.exp(-6.9 * t / rt60)
    ir = np.zeros((n, 2))
    for ch in range(2):
        tail = rng.standard_normal(n) * env
        b, a = signal.butter(1, 4000 / (sr / 2)); tail = signal.lfilter(b, a, tail)  # ar absorve agudos
        er = np.zeros(n)
        for d in rng.uniform(pre, pre + 0.12, 9):          # paredes/arquibancada/box
            er[int(d * sr)] += rng.uniform(0.3, 0.8) * rng.choice([-1, 1])
        ir[:, ch] = er + 0.35 * tail
    ir[:, 1] = width * ir[:, 1] + (1 - width) * ir[:, 0]
    return ir / np.max(np.abs(ir))

def stadium_reverb(st, sr=SR, wet=0.22, rt60=1.6):
    ir = _synthetic_ir(sr, rt60)
    out = np.stack([signal.fftconvolve(st[:, c], ir[:, c])[:len(st)] for c in range(2)], 1)
    return (1 - wet) * st + wet * out * (np.std(st) / (np.std(out) + 1e-9))

def passby(src, sr=SR, speed_kmh=300, d_min=6.0, t_pass=None, side=1, c=343.0,
           reverb=0.22, air=True):
    """Passagem de carro com Doppler FISICO (atraso variavel = distancia/c), ganho 1/r,
    pan pela posicao, absorcao do ar (passa-baixa pela distancia) e reverb de arquibancada.
    src: mono (loop do motor ou engine_synth). Retorna estereo [N,2].
    t_pass: instante (s) em que o carro passa no ponto mais proximo (padrao: meio do clip)."""
    n = len(src); t = np.arange(n) / sr
    t_pass = t_pass if t_pass is not None else n / sr / 2
    v = speed_kmh / 3.6
    x = v * (t - t_pass); r = np.sqrt(x ** 2 + d_min ** 2)       # carro anda no eixo x
    # tempo de emissao: o som que chega em t saiu em t - r/c (resolve iterativo, 3 passos bastam)
    te = t - r / c
    for _ in range(3):
        xe = v * (te - t_pass); re = np.sqrt(xe ** 2 + d_min ** 2); te = t - re / c
    y = np.interp(te * sr, np.arange(n), src, left=0, right=0)  # leitura fracionaria = Doppler
    g = d_min / re; g = g / g.max()
    if air:   # mais longe = mais escuro: crossfade entre seco e passa-baixa 2 kHz
        b, a = signal.butter(2, 2000 / (sr / 2)); dark = signal.lfilter(b, a, y)
        mix = np.clip((re - d_min) / 120.0, 0, 1); y = (1 - mix) * y + mix * dark
    y = y * g
    pan = np.clip(side * xe / np.sqrt(xe ** 2 + (d_min * 0.7) ** 2), -1, 1)  # -1 esq .. +1 dir
    L = y * np.cos((pan + 1) * np.pi / 4); R = y * np.sin((pan + 1) * np.pi / 4)
    st = np.stack([L, R], 1)
    return stadium_reverb(st, sr, wet=reverb) if reverb else st

def onboard(src, sr=SR, rpm=None):
    """Camera onboard: corta agudos (capacete), realca grave, vibracao do chassi."""
    b, a = signal.butter(2, 3200 / (sr / 2)); y = signal.lfilter(b, a, src)
    b, a = signal.butter(2, [40 / (sr / 2), 180 / (sr / 2)], "band"); low = signal.lfilter(b, a, src)
    y = y + 0.8 * low
    if rpm is not None:  # ronco mecanico (trem de forca) a 1x rpm
        y += 0.15 * np.sin(2 * np.pi * np.cumsum(rpm / 60.0) / sr) * np.std(y)
    return np.tanh(1.8 * y / (np.std(y) * 3 + 1e-9)).astype(np.float32)

# ---------------------------------------------------------------- voz
def master_voice(inp, out, lufs=-14, tp=-1.0):
    """Cadeia de voz para Shorts so com ffmpeg: HPF 80, corta lama 300 Hz, presenca 3.5 kHz,
    de-esser, compressor 3:1, limitador e loudnorm em 2 passadas (-14 LUFS, -1 dBTP)."""
    chain = ("highpass=f=80,equalizer=f=300:t=q:w=1.2:g=-2.5,equalizer=f=3500:t=q:w=1.0:g=2.5,"
             "equalizer=f=11000:t=h:w=2000:g=1.5,deesser=i=0.4:m=0.5:f=0.5,"
             "acompressor=threshold=-20dB:ratio=3:attack=8:release=120:makeup=4,"
             "alimiter=limit=0.89:level=false")
    import json, re
    p1 = subprocess.run(["ffmpeg", "-hide_banner", "-i", inp, "-af",
                         chain + f",loudnorm=I={lufs}:TP={tp}:LRA=7:print_format=json", "-f", "null", "-"],
                        capture_output=True, text=True).stderr
    m = json.loads(re.findall(r"\{[^{}]+\}", p1)[-1])
    ln = (f"loudnorm=I={lufs}:TP={tp}:LRA=7:measured_I={m['input_i']}:measured_TP={m['input_tp']}:"
          f"measured_LRA={m['input_lra']}:measured_thresh={m['input_thresh']}:offset={m['target_offset']}:linear=true")
    subprocess.run(["ffmpeg", "-y", "-v", "error", "-i", inp, "-af", chain + "," + ln, "-ar", "48000", out], check=True)

def duck(music, voice, sr=SR, depth_db=-10, att=0.05, rel=0.35):
    """Sidechain simples: abaixa a trilha (estereo/mono) quando a voz (mono) fala."""
    env = np.abs(voice); k = int(0.02 * sr); env = np.convolve(env, np.ones(k) / k, "same")
    on = (env > 0.02).astype(float)
    a_att, a_rel = np.exp(-1 / (att * sr)), np.exp(-1 / (rel * sr))
    g = np.zeros_like(on); s = 0.0
    for i, o in enumerate(on):
        s = a_att * s + (1 - a_att) * o if o > s else a_rel * s + (1 - a_rel) * o
        g[i] = s
    gain = 10 ** (depth_db * g / 20)
    return music * (gain[:, None] if music.ndim == 2 else gain)

# ---------------------------------------------------------------- demo
if __name__ == "__main__" and len(sys.argv) >= 2 and sys.argv[1] == "demo":
    outdir = sys.argv[3] if len(sys.argv) > 3 else "."
    os.makedirs(outdir, exist_ok=True)
    rpm = rpm_curve(6.0)
    for era in ERAS:
        e = engine_synth(rpm, era)
        save(f"{outdir}/synth_{era}_aceleracao.wav", e)
    pb = passby(engine_synth(np.full(SR * 5, 17500, np.float32), "v10_00"), speed_kmh=310)
    save(f"{outdir}/synth_v10_passagem_doppler.wav", pb)
    if len(sys.argv) > 2 and os.path.exists(sys.argv[2]):
        smp, _ = load(sys.argv[2])
        smp = smp[int(0.5 * SR):int(4.5 * SR)]
        save(f"{outdir}/sample_passagem_doppler.wav", passby(np.tile(smp, 2)[:SR * 6], speed_kmh=290))
        save(f"{outdir}/sample_rpm_trocas.wav", sample_engine(smp, rpm, sample_rpm=15000))
    print("ok ->", outdir)
