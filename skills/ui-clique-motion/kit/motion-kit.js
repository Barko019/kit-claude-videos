/* motion-kit.js — animações do estilo "UI clique" (Web Animations API, sem dependências).
   A assinatura do estilo: TUDO entra desfocado + menor + mais baixo e assenta nítido;
   sai acelerando com desfoque; cada evento visual tem um som curto (sound-kit.js).
   API: MK.in, MK.out, MK.words, MK.type, MK.stagger, MK.press, MK.burst, MK.ring,
        MK.confetti, MK.flash, MK.morph, MK.count, MK.draw, MK.swap, MK.wait, MK.bind */
(function () {
  const E = { out: 'cubic-bezier(.16,1,.3,1)', spring: 'cubic-bezier(.34,1.56,.64,1)', in: 'cubic-bezier(.7,0,.84,0)' };
  const S = (n, ...a) => window.SFX && SFX[n] && SFX[n](...a);
  const wait = ms => new Promise(r => setTimeout(r, ms));
  const anim = (el, kf, o) => el.animate(kf, { fill: 'both', ...o }).finished;

  const MK = {
    E, wait,
    /* entrada padrão: blur 14px -> 0, escala .92 -> 1, sobe 24px */
    in(el, { y = 24, x = 0, scale = .92, blur = 14, dur = 650, delay = 0, sound } = {}) {
      if (sound) setTimeout(() => S(sound), delay);
      /* ao terminar, solta a animação (senão ela trava hover/arrasto) e deixa só opacity 1 */
      const a = el.animate([
        { opacity: 0, filter: `blur(${blur}px)`, transform: `translate(${x}px,${y}px) scale(${scale})` },
        { opacity: 1, filter: 'blur(0px)', transform: 'none' }], { duration: dur, delay, easing: E.out, fill: 'both' });
      return a.finished.then(() => { el.style.opacity = '1'; a.cancel(); });
    },
    out(el, { y = -16, scale = .96, blur = 12, dur = 380, delay = 0 } = {}) {
      return anim(el, [{ opacity: 1, filter: 'blur(0)', transform: 'none' },
        { opacity: 0, filter: `blur(${blur}px)`, transform: `translateY(${y}px) scale(${scale})` }], { duration: dur, delay, easing: E.in });
    },
    /* título palavra por palavra (cada palavra nasce borrada) */
    async words(el, { gap = 110, sound = 'type' } = {}) {
      const txt = el.textContent.trim().split(/\s+/); el.textContent = '';
      const spans = txt.map(w => { const s = document.createElement('span'); s.textContent = w; s.style.display = 'inline-block'; s.style.opacity = 0; el.append(s, ' '); return s; });
      await Promise.all(spans.map((s, i) => { setTimeout(() => S(sound, i), i * gap); return MK.in(s, { y: 10, scale: 1, blur: 10, dur: 500, delay: i * gap }); }));
    },
    /* digitação por palavra com cursor verde e tom subindo */
    async type(el, text, { gap = 150 } = {}) {
      el.innerHTML = '<span class="t"></span><span class="mk-caret"></span>';
      const t = el.querySelector('.t'), ws = text.split(' ');
      for (let i = 0; i < ws.length; i++) {
        if (i) t.append(' '); const s = document.createElement('span'); s.textContent = ws[i]; s.style.display = 'inline-block'; t.append(s);
        S('type', i); MK.in(s, { y: 0, scale: 1, blur: 8, dur: 380 }); await wait(gap);
      }
    },
    /* entrada em cascata (lista); pop com tom em escada */
    stagger(els, { gap = 90, y = 30, sound = 'pop', delay = 0 } = {}) {
      return Promise.all([...els].map((e, i) => { setTimeout(() => S(sound, i), delay + i * gap); return MK.in(e, { y, delay: delay + i * gap, dur: 600 }); }));
    },
    /* aperto: afunda .93 e volta com mola + brilho saindo do ponto do clique */
    press(el, ev) {
      S('press');
      el.animate([{ transform: 'scale(1)' }, { transform: 'scale(.93)', offset: .35 }, { transform: 'scale(1)' }], { duration: 420, easing: E.spring });
      if (ev) MK.flash(ev.clientX, ev.clientY, .35);
    },
    /* raios saindo do elemento (alegria/acerto) */
    burst(el, { n = 10, len = 26, r = 70, color = 'var(--mk-green)' } = {}) {
      S('sparkle');
      const b = el.getBoundingClientRect(), cx = b.left + b.width / 2, cy = b.top + b.height / 2;
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2 - Math.PI / 2, d = document.createElement('i');
        Object.assign(d.style, { position: 'fixed', left: cx + 'px', top: cy + 'px', width: '4px', height: len + 'px', borderRadius: '4px', background: color, pointerEvents: 'none', zIndex: 60 });
        document.body.append(d);
        const rot = a * 180 / Math.PI + 90, tx = Math.cos(a), ty = Math.sin(a);
        d.animate([
          { transform: `translate(-50%,-50%) translate(${tx * r * .6}px,${ty * r * .6}px) rotate(${rot}deg) scaleY(0)`, opacity: 1 },
          { transform: `translate(-50%,-50%) translate(${tx * r}px,${ty * r}px) rotate(${rot}deg) scaleY(1)`, opacity: 1, offset: .45 },
          { transform: `translate(-50%,-50%) translate(${tx * r * 1.25}px,${ty * r * 1.25}px) rotate(${rot}deg) scaleY(0)`, opacity: 0 }],
          { duration: 600, easing: E.out }).finished.then(() => d.remove());
      }
    },
    /* anel de brilho que expande (aura do mascote) */
    ring(el, { size = 2.6 } = {}) {
      const b = el.getBoundingClientRect(), d = document.createElement('i'), s = Math.max(b.width, b.height);
      Object.assign(d.style, { position: 'fixed', left: b.left + b.width / 2 - s / 2 + 'px', top: b.top + b.height / 2 - s / 2 + 'px', width: s + 'px', height: s + 'px',
        borderRadius: '50%', boxShadow: '0 0 0 18px rgba(126,224,42,.55), 0 0 60px 30px rgba(126,224,42,.35)', filter: 'blur(8px)', pointerEvents: 'none', zIndex: 0 });
      document.body.append(d);
      d.animate([{ transform: 'scale(.4)', opacity: 1 }, { transform: `scale(${size})`, opacity: 0 }], { duration: 900, easing: E.out }).finished.then(() => d.remove());
    },
    /* confete de mini-mascotes */
    confetti(el, { n = 10 } = {}) {
      const b = el.getBoundingClientRect();
      for (let i = 0; i < n; i++) {
        const d = document.createElement('i'), side = i % 2 ? 1 : -1;
        Object.assign(d.style, { position: 'fixed', left: b.left + b.width / 2 + 'px', top: b.top + b.height / 2 + 'px', width: '16px', height: '13px', borderRadius: '3px',
          background: 'var(--mk-green)', pointerEvents: 'none', zIndex: 60 });
        document.body.append(d);
        const tx = side * (b.width / 2 + 20 + Math.random() * 80), ty = -40 - Math.random() * 120, r = (Math.random() * 2 - 1) * 200;
        d.animate([{ transform: 'translate(-50%,-50%) scale(0)', opacity: 1 },
          { transform: `translate(${tx}px,${ty}px) rotate(${r}deg) scale(1)`, opacity: 1, offset: .5 },
          { transform: `translate(${tx * 1.1}px,${ty + 60}px) rotate(${r * 1.5}deg) scale(.6)`, opacity: 0 }],
          { duration: 1400 + Math.random() * 500, easing: E.out }).finished.then(() => d.remove());
      }
    },
    /* clarão verde radial na tela toda (transição) */
    flash(x = innerWidth / 2, y = innerHeight / 2, strength = 1) {
      let f = document.querySelector('.mk-flash');
      if (!f) { f = document.createElement('div'); f.className = 'mk-flash'; document.body.append(f); }
      f.style.setProperty('--x', x + 'px'); f.style.setProperty('--y', y + 'px');
      f.animate([{ opacity: 0 }, { opacity: strength, offset: .3 }, { opacity: 0 }], { duration: 700, easing: 'ease-out' });
    },
    /* FLIP: um elemento "vira" outro (cartão -> ícone, botão -> pílula) */
    async morph(from, to, { dur = 600 } = {}) {
      const a = from.getBoundingClientRect(); to.style.opacity = 0; to.hidden = false;
      const b = to.getBoundingClientRect(); S('whoosh', .3);
      const sx = b.width / a.width, sy = b.height / a.height, dx = b.left + b.width / 2 - (a.left + a.width / 2), dy = b.top + b.height / 2 - (a.top + a.height / 2);
      await anim(from, [{ transform: 'none', filter: 'blur(0)' }, { transform: `translate(${dx}px,${dy}px) scale(${sx},${sy})`, filter: 'blur(6px)', opacity: 0 }], { duration: dur, easing: E.in });
      from.hidden = true; to.style.opacity = '';
      return MK.in(to, { y: 0, scale: .8, dur: 500, sound: 'pop' });
    },
    /* contador regressivo com dígito rolando + tick */
    async count(numEl, from, { step = 360, prefix = '0:0' } = {}) {
      for (let v = from; v >= 0; v--) {
        numEl.innerHTML = `${prefix}<span>${v}</span>`; S('tick');
        numEl.lastChild.animate([{ transform: 'translateY(90%)', filter: 'blur(4px)', opacity: 0 }, { transform: 'none', filter: 'blur(0)', opacity: 1 }], { duration: 260, easing: E.out });
        await wait(step);
      }
    },
    /* desenha um caminho SVG (traço vai aparecendo) */
    draw(path, { dur = 1200, delay = 0 } = {}) {
      const L = path.getTotalLength(); path.style.strokeDasharray = L;
      return anim(path, [{ strokeDashoffset: L }, { strokeDashoffset: 0 }], { duration: dur, delay, easing: 'cubic-bezier(.65,0,.35,1)' });
    },
    /* troca de cena: sai borrando p/ cima, clarão, entra borrando de baixo */
    async swap(a, b) {
      S('whoosh'); if (a) { await MK.out(a, { dur: 320 }); a.hidden = true; }
      MK.flash(); b.hidden = false; return MK.in(b, { y: 40, dur: 700 });
    },
    /* liga o estilo numa página comum: [data-press] em botões, [data-reveal] ao rolar */
    bind(root = document) {
      root.addEventListener('pointerdown', e => { const t = e.target.closest('[data-press]'); if (t) MK.press(t, e); });
      root.addEventListener('pointerover', e => { const t = e.target.closest('[data-hover-sound]'); if (t && !t._h) { t._h = 1; const sib = [...t.parentNode.querySelectorAll('[data-hover-sound]')]; S('hover', sib.indexOf(t)); setTimeout(() => t._h = 0, 250); } });
      const io = new IntersectionObserver(es => es.forEach(en => {
        if (!en.isIntersecting) return; io.unobserve(en.target);
        const kids = en.target.matches('[data-reveal="stagger"]') ? en.target.children : null;
        en.target.style.opacity = 1;
        kids ? MK.stagger(kids, { sound: null }) : MK.in(en.target, { delay: +en.target.dataset.delay || 0 });
      }), { threshold: .2 });
      root.querySelectorAll('[data-reveal]').forEach(el => io.observe(el));
    },
  };
  window.MK = MK;
})();
