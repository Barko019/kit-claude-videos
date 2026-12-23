/* sound-kit.js — sons de UI sintetizados (WebAudio), sem arquivos.
   Mapeado do vídeo de referência: pop em escada, digitação com tom subindo,
   tick de contador, whoosh de transição, ding de "pronto", thump de impacto.
   Uso: SFX.pop(i) SFX.type(i) SFX.tick() SFX.whoosh() SFX.ding() SFX.press() SFX.thump()
   O áudio só liga depois do 1º gesto do usuário (regra dos navegadores). */
(function () {
  let ctx, master, muted = false;
  function ac() {
    if (!ctx) {
      ctx = new (window.AudioContext || window.webkitAudioContext)();
      master = ctx.createGain(); master.gain.value = 0.55;
      const comp = ctx.createDynamicsCompressor();
      master.connect(comp).connect(ctx.destination);
    }
    if (ctx.state === 'suspended') ctx.resume();
    return ctx;
  }
  ['pointerdown', 'keydown', 'touchstart'].forEach(e => addEventListener(e, ac, { once: true, passive: true }));

  function env(g, t, a, peak, d) {
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(peak, t + a);
    g.gain.exponentialRampToValueAtTime(0.0001, t + a + d);
  }
  function osc(type, f0, f1, dur, peak, at = 0, a = 0.004) {
    const c = ac(), t = c.currentTime + at, o = c.createOscillator(), g = c.createGain();
    o.type = type; o.frequency.setValueAtTime(f0, t);
    if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(f1, t + dur);
    env(g, t, a, peak, dur); o.connect(g).connect(master); o.start(t); o.stop(t + a + dur + 0.05);
  }
  let noiseBuf;
  function noise(dur, fType, f0, f1, peak, q = 1, at = 0, a = 0.01) {
    const c = ac(), t = c.currentTime + at;
    if (!noiseBuf) { noiseBuf = c.createBuffer(1, c.sampleRate, c.sampleRate); const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
    const s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
    s.buffer = noiseBuf; s.loop = true; f.type = fType; f.Q.value = q;
    f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(f1, t + a + dur);
    env(g, t, a, peak, dur); s.connect(f).connect(g).connect(master); s.start(t); s.stop(t + a + dur + 0.05);
  }
  const semi = n => Math.pow(2, n / 12);
  /* só toca depois do 1º gesto do usuário (antes disso o navegador bloqueia e reclama no console) */
  const ativo = () => !navigator.userActivation || navigator.userActivation.hasBeenActive;
  const go = fn => (...a) => { if (!muted && ativo()) try { fn(...a); } catch (e) {} };

  window.SFX = {
    /* bolha curta; i sobe o tom (itens de lista em escada) */
    pop: go((i = 0) => { const f = 520 * semi(i * 2); osc('sine', f * 1.6, f, 0.09, 0.5); noise(0.02, 'highpass', 3000, 3000, 0.08); }),
    /* tecla: blip suave, tom sobe a cada palavra */
    type: go((i = 0) => { const f = 330 * semi(Math.min(i, 14)); osc('triangle', f, f * 0.98, 0.06, 0.28); noise(0.015, 'bandpass', 4000, 4000, 0.06, 2); }),
    /* tick seco do contador */
    tick: go(() => { osc('square', 1800, 1700, 0.025, 0.08); noise(0.02, 'highpass', 5000, 5000, 0.1); }),
    /* clique/aperto de botão */
    press: go(() => { osc('sine', 240, 120, 0.08, 0.6); noise(0.025, 'bandpass', 2500, 1500, 0.2, 1.5); }),
    /* transição de cena */
    whoosh: go((dur = 0.35) => noise(dur, 'bandpass', 400, 3200, 0.35, 0.9, 0, dur * 0.6)),
    /* fim / sucesso */
    ding: go(() => { osc('sine', 1320, 1320, 0.9, 0.3, 0, 0.003); osc('sine', 1980, 1980, 0.6, 0.15, 0.06, 0.003); }),
    /* batida grave de impacto (entrada de logo/mascote) */
    thump: go(() => { osc('sine', 140, 45, 0.25, 0.9); noise(0.04, 'lowpass', 1200, 300, 0.25); }),
    /* faísca para explosão de raios / confete */
    sparkle: go(() => { for (let k = 0; k < 4; k++) osc('sine', 1800 * semi(k * 3), 1800 * semi(k * 3), 0.12, 0.08, k * 0.035); }),
    /* hover: nota suave de vidro, escala pentatônica (cada item uma nota); bem baixo, ataque macio */
    hover: go((i = 0) => { const pent = [0, 2, 4, 7, 9, 12, 14], f = 880 * semi(pent[((i % 7) + 7) % 7]);
      osc('sine', f, f, 0.16, 0.05, 0, 0.012); osc('sine', f * 2, f * 2, 0.08, 0.012, 0, 0.012); }),
    mute(v = !muted) { muted = v; return muted; },
    unlock: ac,
  };
})();
