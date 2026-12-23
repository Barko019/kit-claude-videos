// blocky_character_3d.js — boneco "blocky moderno" próprio (estilo avatar de blocos com
// roupa em camadas e rosto de anime). Nada de asset de terceiros: tudo primitiva + canvas.
// Uso:
//   import { createBlockyCharacter } from '/__skill__/blocky_character_3d.js';
//   const c = createBlockyCharacter({ skin:'#f1d3bd', hair:{style:'messy', color:'#5a3320'},
//              top:{type:'hoodie', color:'#2b2b33'}, pants:{color:'#4f6f9c'}, shoes:{color:'#222'} });
//   scene.add(c.group);
//   c.pose({ t, walk: c.walkPhase(dist), walkAmt: 1, expr: 'worried', talk: 0.6, look:[0.3,0] });
// Frente = +Z. 1 unidade = 1 m. Base no chão (y=0).
import { THREE } from './corrida_hybrid_engine.js';
import { mergeVertices } from './vendor/BufferGeometryUtils.js';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

// ------------------------------------------------------------ geometria
const _geoCache = new Map();
export function roundedBox(w, h, d, r, seg = 10) {
  const key = [w, h, d, r, seg].map((n) => n.toFixed(4)).join('|');
  if (_geoCache.has(key)) return _geoCache.get(key);
  r = Math.min(r, w / 2 - 1e-4, h / 2 - 1e-4, d / 2 - 1e-4);
  let g = new THREE.BoxGeometry(w, h, d, seg, seg, seg);
  g.deleteAttribute('normal'); g.deleteAttribute('uv');
  g = mergeVertices(g, 1e-5);
  const p = g.attributes.position, v = new THREE.Vector3(), inn = new THREE.Vector3();
  const hw = w / 2 - r, hh = h / 2 - r, hd = d / 2 - r;
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    inn.set(clamp(v.x, -hw, hw), clamp(v.y, -hh, hh), clamp(v.z, -hd, hd));
    const n = v.clone().sub(inn);
    if (n.lengthSq() > 1e-12) n.normalize().multiplyScalar(r);
    v.copy(inn).add(n);
    p.setXYZ(i, v.x, v.y, v.z);
  }
  g.computeVertexNormals();
  _geoCache.set(key, g);
  return g;
}

// ------------------------------------------------------------ materiais
const _matCache = new Map();
function mat(color, o = {}) {
  const key = color + JSON.stringify(o);
  if (_matCache.has(key)) return _matCache.get(key);
  const m = new THREE.MeshStandardMaterial({ color: new THREE.Color(color), roughness: o.rough ?? 0.78, metalness: 0, map: o.map || null });
  _matCache.set(key, m);
  return m;
}
// tecido: ruído suave (jeans, moletom) para não parecer plástico
const _clothTex = new Map();
function clothTex(kind) {
  if (_clothTex.has(kind)) return _clothTex.get(kind);
  const c = document.createElement('canvas'); c.width = c.height = 256;
  const x = c.getContext('2d');
  x.fillStyle = '#fff'; x.fillRect(0, 0, 256, 256);
  let s = 1234 + kind.length * 77;
  const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  if (kind === 'denim') {
    for (let i = 0; i < 2600; i++) { const g = 200 + rnd() * 55; x.fillStyle = `rgba(${g},${g},${g},0.55)`; x.fillRect(rnd() * 256, rnd() * 256, 1 + rnd() * 6, 1); }
    for (let i = 0; i < 90; i++) { x.fillStyle = 'rgba(255,255,255,0.35)'; x.beginPath(); x.ellipse(rnd() * 256, rnd() * 256, 8 + rnd() * 20, 2 + rnd() * 5, rnd() * 3, 0, 7); x.fill(); }
  } else {
    for (let i = 0; i < 1800; i++) { const g = 215 + rnd() * 40; x.fillStyle = `rgba(${g},${g},${g},0.5)`; x.fillRect(rnd() * 256, rnd() * 256, 2, 2); }
  }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace;
  _clothTex.set(kind, t);
  return t;
}

function box(parent, w, h, d, r, material, pos = [0, 0, 0], rot) {
  const m = new THREE.Mesh(roundedBox(w, h, d, r), material);
  m.position.set(...pos); if (rot) m.rotation.set(...rot);
  m.castShadow = true; m.receiveShadow = true;
  parent.add(m);
  return m;
}
function cone(parent, rTop, rBot, h, material, pos, rot, seg = 5) {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(rTop, rBot, h, seg), material);
  m.position.set(...pos); if (rot) m.rotation.set(...rot);
  m.castShadow = true; m.receiveShadow = true;
  parent.add(m);
  return m;
}

// ------------------------------------------------------------ rosto (canvas)
// Expressões: sobrancelha (ângulo e altura), pálpebra de cima/baixo, tamanho da pupila, boca.
export const EXPRS = {
  neutral:    { brow: 0,     browY: 0,   lid: 0.18, lidB: 0,    pupil: 1,    mouth: 'line' },
  calm:       { brow: -0.05, browY: 0,   lid: 0.34, lidB: 0.05, pupil: 1,    mouth: 'smile_s' },
  happy:      { brow: 0.1,   browY: 6,   lid: 0.22, lidB: 0.12, pupil: 1,    mouth: 'smile', blush: 0.5 },
  worried:    { brow: 0.42,  browY: 8,   lid: 0.08, lidB: 0,    pupil: 0.9,  mouth: 'frown_s' },
  scared:     { brow: 0.55,  browY: 16,  lid: 0,    lidB: 0,    pupil: 0.62, mouth: 'o' },
  sad:        { brow: 0.5,   browY: 4,   lid: 0.4,  lidB: 0.05, pupil: 1,    mouth: 'frown' },
  suspicious: { brow: -0.3,  browY: -6,  lid: 0.48, lidB: 0.14, pupil: 0.9,  mouth: 'flat' },
  shocked:    { brow: 0.35,  browY: 20,  lid: 0,    lidB: 0,    pupil: 0.5,  mouth: 'O' },
  blank:      { brow: 0,     browY: 0,   lid: 0.3,  lidB: 0,    pupil: 1,    mouth: 'none', hollow: true },
};

function drawFace(ctx, S, o, st) {
  const e = { ...EXPRS[st.expr || 'neutral'] };
  const sz = S;
  ctx.clearRect(0, 0, sz, sz);
  const blink = st.blinkAmt || 0;
  const lid = clamp(e.lid + blink * (1 - e.lid), 0, 1);
  const lidB = e.lidB;
  const [lx, ly] = st.look || [0, 0];
  const eyeY = sz * 0.5, eyeDX = sz * 0.2;
  const EW = sz * 0.125, EH = sz * 0.175;
  const ink = o.lineColor;

  // bochecha corada
  const blush = e.blush || o.blush || 0;
  if (blush > 0) {
    for (const s of [-1, 1]) {
      const g = ctx.createRadialGradient(sz / 2 + s * sz * 0.27, sz * 0.7, 1, sz / 2 + s * sz * 0.27, sz * 0.7, sz * 0.09);
      g.addColorStop(0, `rgba(255,120,130,${0.45 * blush})`); g.addColorStop(1, 'rgba(255,120,130,0)');
      ctx.fillStyle = g; ctx.fillRect(0, 0, sz, sz);
    }
  }

  for (const s of [-1, 1]) {
    const cx = sz / 2 + s * eyeDX, cy = eyeY;
    // formato do olho (topo mais reto, base arredondada)
    const top = cy - EH * (1 - lid * 1.9), bot = cy + EH * (1 - lidB * 1.5);
    const open = bot - top;
    if (open > 4) {
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(cx - EW, top + EH * 0.18);
      ctx.quadraticCurveTo(cx - EW * 0.2 * s, top - EH * 0.08, cx + EW, top + EH * 0.12);
      ctx.quadraticCurveTo(cx + EW * 1.05, bot - EH * 0.1, cx, bot);
      ctx.quadraticCurveTo(cx - EW * 1.05, bot - EH * 0.1, cx - EW, top + EH * 0.18);
      ctx.closePath();
      ctx.fillStyle = '#fbfbfd'; ctx.fill();
      ctx.clip();
      if (!e.hollow) {
        // íris grande de anime com degradê
        const ix = cx + lx * EW * 0.32, iy = cy + 4 - ly * EH * 0.25;
        const IR = EW * 0.78, IRy = EH * 0.86;
        const g = ctx.createLinearGradient(0, iy - IRy, 0, iy + IRy);
        g.addColorStop(0, o.eyeDark); g.addColorStop(0.55, o.eyeColor); g.addColorStop(1, o.eyeLight);
        ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(ix, iy, IR, IRy, 0, 0, 7); ctx.fill();
        ctx.fillStyle = '#100c12'; ctx.beginPath(); ctx.ellipse(ix, iy + 2, IR * 0.42 * e.pupil, IRy * 0.46 * e.pupil, 0, 0, 7); ctx.fill();
        // brilhos
        ctx.fillStyle = 'rgba(255,255,255,0.95)';
        ctx.beginPath(); ctx.ellipse(ix - IR * 0.35, iy - IRy * 0.42, IR * 0.24, IRy * 0.2, -0.4, 0, 7); ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,0.6)';
        ctx.beginPath(); ctx.arc(ix + IR * 0.35, iy + IRy * 0.4, IR * 0.12, 0, 7); ctx.fill();
      } else {
        ctx.fillStyle = '#d9dbe2'; ctx.fillRect(cx - EW, top - 5, EW * 2, open + 10);
      }
      // sombra da pálpebra
      const sh = ctx.createLinearGradient(0, top, 0, top + EH * 0.5);
      sh.addColorStop(0, 'rgba(40,20,30,0.35)'); sh.addColorStop(1, 'rgba(40,20,30,0)');
      ctx.fillStyle = sh; ctx.fillRect(cx - EW * 1.2, top - 2, EW * 2.4, EH * 0.6);
      ctx.restore();
    }
    // linha de cílio de cima (grossa) — sempre, mesmo de olho fechado
    ctx.strokeStyle = ink; ctx.lineCap = 'round';
    ctx.lineWidth = sz * (o.lashes ? 0.03 : 0.022);
    ctx.beginPath();
    const ty = open > 4 ? top : cy + EH * 0.35;
    ctx.moveTo(cx - EW * 1.12, ty + EH * 0.22);
    ctx.quadraticCurveTo(cx - EW * 0.2 * s, ty - EH * 0.12, cx + EW * 1.12, ty + EH * 0.14);
    ctx.stroke();
    if (o.lashes) { // cílio de canto
      const ox = cx + s * EW * 1.1;
      ctx.beginPath(); ctx.moveTo(ox, ty + EH * 0.18); ctx.lineTo(ox + s * EW * 0.35, ty - EH * 0.08); ctx.stroke();
    }
    if (open > 4) { // linha de baixo fina
      ctx.lineWidth = sz * 0.006; ctx.strokeStyle = 'rgba(60,30,40,0.55)';
      ctx.beginPath(); ctx.moveTo(cx - EW * 0.6, bot - 1); ctx.quadraticCurveTo(cx, bot + 3, cx + EW * 0.6, bot - 1); ctx.stroke();
    }
    // sobrancelha (lado interno sobe com brow>0)
    const by = cy - EH - sz * 0.07 - e.browY;
    const inner = sz / 2 + s * sz * 0.09, outer = sz / 2 + s * sz * 0.33;
    ctx.strokeStyle = o.browColor; ctx.lineWidth = sz * 0.02;
    ctx.beginPath();
    ctx.moveTo(inner, by - e.brow * sz * 0.07);
    ctx.quadraticCurveTo((inner + outer) / 2, by - sz * 0.02 - e.brow * sz * 0.02, outer, by + e.brow * sz * 0.04 + sz * 0.012);
    ctx.stroke();
  }

  // boca
  const mx = sz / 2, my = sz * 0.8;
  // nariz: sombrinha
  ctx.fillStyle = 'rgba(150,80,70,0.35)'; ctx.beginPath(); ctx.ellipse(mx + sz * 0.008, sz * 0.67, sz * 0.012, sz * 0.008, 0, 0, 7); ctx.fill();
  const talk = st.talk || 0;
  ctx.strokeStyle = '#5a2a2e'; ctx.lineWidth = sz * 0.011; ctx.lineCap = 'round';
  if (talk > 0.08) {
    const w = sz * (0.035 + 0.02 * (st.viseme === 'o' ? -0.4 : 0.3)), h = sz * 0.055 * talk;
    ctx.fillStyle = '#6b2730'; ctx.beginPath(); ctx.ellipse(mx, my + h * 0.2, w, Math.max(2, h), 0, 0, 7); ctx.fill();
    ctx.fillStyle = '#d9707a'; ctx.beginPath(); ctx.ellipse(mx, my + h * 0.75, w * 0.6, Math.max(1, h * 0.35), 0, 0, 7); ctx.fill();
    return;
  }
  ctx.beginPath();
  switch (e.mouth) {
    case 'none': break;
    case 'line': ctx.moveTo(mx - sz * 0.03, my); ctx.lineTo(mx + sz * 0.03, my); ctx.stroke(); break;
    case 'flat': ctx.moveTo(mx - sz * 0.035, my + 2); ctx.lineTo(mx + sz * 0.02, my); ctx.stroke(); break;
    case 'smile_s': ctx.moveTo(mx - sz * 0.03, my - 2); ctx.quadraticCurveTo(mx, my + sz * 0.018, mx + sz * 0.03, my - 2); ctx.stroke(); break;
    case 'smile': ctx.moveTo(mx - sz * 0.045, my - 4); ctx.quadraticCurveTo(mx, my + sz * 0.035, mx + sz * 0.045, my - 4); ctx.stroke(); break;
    case 'frown_s': ctx.moveTo(mx - sz * 0.028, my + 3); ctx.quadraticCurveTo(mx, my - sz * 0.012, mx + sz * 0.028, my + 3); ctx.stroke(); break;
    case 'frown': ctx.moveTo(mx - sz * 0.035, my + 5); ctx.quadraticCurveTo(mx, my - sz * 0.02, mx + sz * 0.035, my + 5); ctx.stroke(); break;
    case 'o': ctx.fillStyle = '#6b2730'; ctx.ellipse(mx, my, sz * 0.016, sz * 0.022, 0, 0, 7); ctx.fill(); break;
    case 'O': ctx.fillStyle = '#6b2730'; ctx.ellipse(mx, my + 4, sz * 0.026, sz * 0.04, 0, 0, 7); ctx.fill(); break;
  }
}

// ------------------------------------------------------------ cabelo
// mecha = cunha arredondada (cilindro afinando, achatado), como cabelo de avatar anime
function lock(parent, m, len, wid, pos, rot, flat = 0.55) {
  const g = new THREE.CylinderGeometry(wid, wid * 0.08, len, 8, 3);
  g.translate(0, -len / 2, 0); // pivô na raiz
  const o = new THREE.Mesh(g, m); o.position.set(...pos); o.rotation.set(...rot);
  o.scale.z = flat; o.castShadow = true; o.receiveShadow = true; parent.add(o); return o;
}
function buildHair(head, H, o) {
  const hm = mat(o.hair.color, { rough: 0.5 });
  const { w, h, d } = H;
  const g = new THREE.Group(); head.add(g);
  const style = o.hair.style || 'messy';
  // calota arredondada (topo + laterais altas + nuca)
  box(g, w * 1.09, h * 0.4, d * 1.09, Math.min(w, h) * 0.2, hm, [0, h * 0.86, -d * 0.01]);
  box(g, w * 1.08, h * 0.8, d * 0.5, Math.min(w, h) * 0.2, hm, [0, h * 0.56, -d * 0.3]);
  // franja: mechas largas caindo sobre a testa, alternando comprimento
  const n = style === 'bun' || style === 'ponytail' ? 5 : 7;
  for (let i = 0; i < n; i++) {
    const u = (i / (n - 1)) * 2 - 1;
    const len = h * (style === 'bun' || style === 'ponytail' ? 0.24 : 0.36) * (1 - 0.3 * Math.abs(u)) * (i % 2 ? 0.85 : 1.05);
    lock(g, hm, len, w * 0.11, [u * w * 0.43, h * 0.96, d * 0.5], [-0.22 + 0.1 * Math.abs(u), 0, u * 0.38 + (style === 'bun' ? u * 0.3 : 0)], 0.45);
  }
  // laterais (costeletas) e camadas de trás
  for (const s of [-1, 1]) {
    const len = style === 'long' ? h * 1.25 : h * 0.55;
    lock(g, hm, len, w * 0.12, [s * w * 0.5, h * 0.92, d * 0.15], [0.12, 0, s * 0.12], 0.65);
    lock(g, hm, len * 0.9, w * 0.12, [s * w * 0.5, h * 0.92, -d * 0.1], [-0.05, 0, s * 0.16], 0.65);
  }
  if (style === 'messy' || style === 'spiky') {
    for (let i = 0; i < 5; i++) lock(g, hm, h * 0.42, w * 0.12, [(i - 2) * w * 0.2, h * 0.95, -d * 0.48], [-0.35, 0, (i - 2) * 0.2], 0.6);
    for (let i = 0; i < 3; i++) lock(g, hm, h * 0.2, w * 0.15, [(i - 1) * w * 0.3, h * 1.02, d * 0.05], [-2.5, 0, (i - 1) * 0.3], 0.5);
  }
  if (style === 'long') box(g, w * 1.1, h * 1.3, d * 0.34, 0.1, hm, [0, h * 0.25, -d * 0.4]);
  if (style === 'bob') { for (const s of [-1, 1]) box(g, w * 0.2, h * 0.75, d * 0.95, 0.09, hm, [s * w * 0.5, h * 0.45, -d * 0.05]); }
  if (style === 'ponytail') { box(g, w * 0.3, h * 0.28, d * 0.3, 0.1, hm, [0, h * 0.8, -d * 0.62]); lock(g, hm, h * 1.1, w * 0.16, [0, h * 0.8, -d * 0.7], [-0.25, 0, 0], 0.8); }
  if (style === 'bun') box(g, w * 0.44, h * 0.4, d * 0.44, w * 0.18, hm, [0, h * 1.12, -d * 0.2]);
}

// ------------------------------------------------------------ boneco
export function createBlockyCharacter(opts = {}) {
  const o = {
    skin: '#f2d4bf', heightMeters: 1.62, lineColor: '#2a1a1c', lashes: false, blush: 0,
    eyeColor: '#6b4a2e', hair: { style: 'messy', color: '#4a2c1a' },
    top: { type: 'hoodie', color: '#2c2c34', color2: '#e8e8ea' },
    pants: { color: '#5d7fae', denim: true }, shoes: { color: '#1e1e22', sole: '#f2f2f2' },
    ...opts,
  };
  o.hair = { style: 'messy', color: '#4a2c1a', ...(opts.hair || {}) };
  o.top = { type: 'hoodie', color: '#2c2c34', color2: '#e8e8ea', ...(opts.top || {}) };
  o.pants = { color: '#5d7fae', denim: true, ...(opts.pants || {}) };
  o.shoes = { color: '#1e1e22', sole: '#f2f2f2', ...(opts.shoes || {}) };
  const ec = new THREE.Color(o.eyeColor);
  o.eyeDark = '#' + ec.clone().multiplyScalar(0.45).getHexString();
  o.eyeLight = '#' + ec.clone().lerp(new THREE.Color('#ffffff'), 0.35).getHexString();
  o.browColor = o.browColor || '#' + new THREE.Color(o.hair.color).multiplyScalar(0.8).getHexString();

  const S = o.heightMeters / 1.8;
  const group = new THREE.Group();
  const root = new THREE.Group(); root.scale.setScalar(S); group.add(root);

  const skin = mat(o.skin, { rough: 0.6 });
  const topM = mat(o.top.color, { map: clothTex('knit') });
  const top2 = mat(o.top.color2 || '#ddd', { map: clothTex('knit') });
  const pantsM = mat(o.pants.color, { map: o.pants.denim ? clothTex('denim') : clothTex('knit') });
  const shoeM = mat(o.shoes.color, { rough: 0.5 });
  const soleM = mat(o.shoes.sole, { rough: 0.6 });
  const shortSleeve = o.top.type === 'tshirt' || o.top.type === 'dress';

  // quadril
  const HIP_Y = 0.74;
  const hips = new THREE.Group(); hips.position.y = HIP_Y; root.add(hips);
  box(hips, 0.46, 0.16, 0.27, 0.06, o.top.type === 'dress' ? topM : pantsM, [0, 0.03, 0]);

  // pernas
  const legs = {};
  for (const [side, s] of [['L', 1], ['R', -1]]) {
    const hip = new THREE.Group(); hip.position.set(s * 0.115, 0, 0); hips.add(hip);
    box(hip, 0.2, 0.38, 0.22, 0.07, pantsM, [0, -0.17, 0]);
    const knee = new THREE.Group(); knee.position.y = -0.36; hip.add(knee);
    box(knee, 0.19, 0.3, 0.21, 0.07, pantsM, [0, -0.13, 0]);
    box(knee, 0.205, 0.06, 0.225, 0.03, pantsM, [0, -0.25, 0]); // barra dobrada
    const shoe = new THREE.Group(); shoe.position.y = -0.3; knee.add(shoe);
    box(shoe, 0.21, 0.1, 0.32, 0.05, shoeM, [0, -0.025, 0.04]);
    box(shoe, 0.22, 0.035, 0.33, 0.015, soleM, [0, -0.075, 0.04]);
    legs[side] = { hip, knee };
  }

  // tronco
  const torso = new THREE.Group(); torso.position.y = HIP_Y + 0.06; root.add(torso);
  const chest = new THREE.Group(); torso.add(chest);
  const T = o.top.type;
  if (T === 'hoodie') {
    box(chest, 0.52, 0.54, 0.3, 0.09, topM, [0, 0.26, 0]);
    box(chest, 0.5, 0.07, 0.3, 0.03, topM, [0, -0.0, 0]); // barra
    box(chest, 0.3, 0.13, 0.03, 0.02, topM, [0, 0.1, 0.15]); // bolso canguru
    box(chest, 0.44, 0.15, 0.16, 0.07, topM, [0, 0.5, -0.12]); // capuz caído
    for (const s of [-1, 1]) cone(chest, 0.008, 0.008, 0.16, top2, [s * 0.06, 0.4, 0.16], null, 6); // cordões
  } else if (T === 'jacket') {
    box(chest, 0.48, 0.5, 0.26, 0.07, top2, [0, 0.25, 0]); // camiseta por baixo
    for (const s of [-1, 1]) box(chest, 0.18, 0.55, 0.3, 0.06, topM, [s * 0.17, 0.27, 0.005]); // jaqueta aberta
    box(chest, 0.5, 0.55, 0.2, 0.07, topM, [0, 0.27, -0.06]);
    for (const s of [-1, 1]) box(chest, 0.1, 0.18, 0.05, 0.02, topM, [s * 0.11, 0.47, 0.14], [0, 0, s * 0.35]); // gola
  } else if (T === 'dress') {
    box(chest, 0.46, 0.5, 0.27, 0.08, topM, [0, 0.27, 0]);
    box(chest, 0.47, 0.06, 0.28, 0.03, top2, [0, 0.06, 0]); // faixa
    const sk = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.37, 0.42, 8, 1, true), topM);
    sk.material = sk.material.clone(); sk.material.side = THREE.DoubleSide;
    sk.position.set(0, -0.2, 0); sk.scale.z = 0.72; sk.castShadow = true; chest.add(sk);
  } else { // tshirt / blouse
    box(chest, 0.5, 0.54, 0.28, 0.08, topM, [0, 0.26, 0]);
  }
  // pescoço e cabeça
  box(chest, 0.14, 0.09, 0.14, 0.04, skin, [0, 0.56, 0]);
  const neck = new THREE.Group(); neck.position.y = 0.58; chest.add(neck);
  const head = new THREE.Group(); head.rotation.order = 'YXZ'; neck.add(head);
  const H = { w: 0.5, h: 0.52, d: 0.46 };
  const HR = 0.19;
  box(head, H.w, H.h, H.d, HR, skin, [0, H.h / 2, 0]);
  for (const s of [-1, 1]) box(head, 0.05, 0.1, 0.07, 0.02, skin, [s * H.w * 0.5, H.h * 0.45, -0.02]); // orelhas
  buildHair(head, H, o);

  // rosto: casca da própria cabeça (1% maior) com UV de projeção frontal
  const FS = 256, FW = 0.44, FH = 0.44, FCY = H.h * 0.42;
  const fc = document.createElement('canvas'); fc.width = fc.height = FS;
  const fctx = fc.getContext('2d');
  const faceTex = new THREE.CanvasTexture(fc); faceTex.colorSpace = THREE.SRGBColorSpace; faceTex.anisotropy = 4;
  faceTex.wrapS = faceTex.wrapT = THREE.ClampToEdgeWrapping;
  const faceMat = new THREE.MeshStandardMaterial({ map: faceTex, transparent: true, roughness: 0.45, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  const fg = roundedBox(H.w, H.h, H.d, HR).clone();
  { const p = fg.attributes.position, uv = new Float32Array(p.count * 2);
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i) + H.h / 2, z = p.getZ(i);
      if (z > H.d * 0.12) { uv[i * 2] = x / FW + 0.5; uv[i * 2 + 1] = (y - FCY) / FH + 0.5; } else { uv[i * 2] = -2; uv[i * 2 + 1] = -2; }
    }
    fg.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); }
  const facePlane = new THREE.Mesh(fg, faceMat);
  facePlane.scale.setScalar(1.006); facePlane.position.set(0, H.h / 2, 0);
  facePlane.renderOrder = 2;
  head.add(facePlane);
  let faceKey = '';

  // braços
  const arms = {};
  for (const [side, s] of [['L', 1], ['R', -1]]) {
    const sh = new THREE.Group(); sh.position.set(s * 0.32, 0.47, 0); chest.add(sh);
    box(sh, 0.15, 0.12, 0.17, 0.06, topM, [0, -0.03, 0]); // ombro
    box(sh, 0.13, 0.29, 0.145, 0.055, shortSleeve ? skin : topM, [0, -0.15, 0]);
    if (shortSleeve) box(sh, 0.165, 0.12, 0.175, 0.05, topM, [0, -0.04, 0]);
    const el = new THREE.Group(); el.position.y = -0.28; sh.add(el);
    box(el, 0.12, 0.24, 0.13, 0.05, shortSleeve ? skin : topM, [0, -0.11, 0]);
    if (!shortSleeve) box(el, 0.15, 0.04, 0.16, 0.02, T === 'hoodie' ? topM : top2, [0, -0.22, 0]); // punho
    const hand = new THREE.Group(); hand.position.y = -0.25; el.add(hand);
    box(hand, 0.12, 0.12, 0.1, 0.045, skin, [0, -0.05, 0.005]);
    box(hand, 0.04, 0.06, 0.05, 0.02, skin, [-s * 0.05, -0.04, 0.04], [0, 0, -s * 0.4]); // polegar
    arms[side] = { sh, el, hand };
  }

  let seed = (o.seed ?? Math.random() * 10);

  function pose(st = {}) {
    const t = st.t ?? 0;
    const amt = st.walkAmt ?? 0, ph = st.walk ?? 0;
    const sit = st.sit ?? 0;
    const sw = Math.sin(ph), cw = Math.cos(ph);
    // pernas
    const legSwing = 0.5 * amt;
    const kL = amt * (0.12 + 0.55 * Math.max(0, Math.sin(ph + 1.2)));
    const kR = amt * (0.12 + 0.55 * Math.max(0, Math.sin(ph + Math.PI + 1.2)));
    legs.L.hip.rotation.x = sw * legSwing * (1 - sit) - sit * Math.PI / 2 + (st.legL || 0);
    legs.R.hip.rotation.x = -sw * legSwing * (1 - sit) - sit * Math.PI / 2 + (st.legR || 0);
    legs.L.knee.rotation.x = kL * (1 - sit) + sit * Math.PI / 2;
    legs.R.knee.rotation.x = kR * (1 - sit) + sit * Math.PI / 2;
    legs.L.hip.rotation.z = sit * 0.05; legs.R.hip.rotation.z = -sit * 0.05;
    // quadril: balanço vertical e giro
    // vida parado: respiração, troca de peso, balanço leve (idle 0 = estátua)
    const idle = (st.idle ?? 1) * (1 - amt) * (1 - sit);
    const breathe = Math.sin(t * 2.0 + seed) * (0.006 + 0.01 * (st.idle ?? 1));
    const shift = Math.sin(t * 0.55 + seed * 1.7) * 0.5 + Math.sin(t * 0.23 + seed) * 0.5;
    hips.position.x = shift * 0.018 * idle;
    hips.position.y = HIP_Y - amt * 0.035 * (0.5 - 0.5 * Math.cos(2 * ph)) - Math.abs(shift) * 0.006 * idle;
    hips.rotation.y = sw * 0.1 * amt;
    hips.rotation.z = shift * 0.025 * idle + cw * 0.025 * amt;
    torso.position.y = hips.position.y + 0.06;
    torso.rotation.set((st.lean ?? 0) + amt * 0.06 + breathe * 0.6, -sw * 0.12 * amt + (st.torsoYaw || 0), sw * 0.02 * amt - shift * 0.03 * idle);
    chest.scale.set(1, 1 + breathe, 1 + breathe * 1.5);
    const tk = clamp(st.talk || 0, 0, 1) > 0 && st.gesture !== false ? 1 : 0;
    const gest = tk * (0.5 + 0.5 * Math.sin(t * 2.3 + seed)) * 0.18;
    // braços: balanço oposto + ajustes manuais
    const relax = 0.07;
    const swayA = Math.sin(t * 0.9 + seed) * 0.035 * idle;
    arms.L.sh.rotation.set(-(st.armL ?? 0) + sw * -0.5 * amt + swayA, 0, relax + (st.armLOut ?? 0) + Math.abs(breathe) * 0.8 * idle);
    arms.R.sh.rotation.set(-(st.armR ?? 0) + sw * 0.5 * amt - swayA - gest, 0, -relax - (st.armROut ?? 0) - Math.abs(breathe) * 0.8 * idle);
    arms.L.sh.rotation.y = st.armLTwist || 0; arms.R.sh.rotation.y = st.armRTwist || 0;
    arms.L.el.rotation.x = -((st.elbowL ?? 0.12) + 0.25 * amt);
    arms.R.el.rotation.x = -((st.elbowR ?? 0.12) + 0.25 * amt + 0.35 * amt * Math.max(0, sw) + gest * 2.2);
    arms.L.el.rotation.x -= 0.35 * amt * Math.max(0, -sw);
    // cabeça
    const hd = st.head || {};
    const nod = tk * Math.sin(t * 4.6 + seed) * 0.035;
    const drift = (Math.sin(t * 0.7 + seed * 2.3) * 0.03 + Math.sin(t * 1.9 + seed) * 0.012) * (st.idle ?? 1) * (1 - amt);
    head.rotation.set((hd.pitch || 0) + Math.sin(t * 1.3 + seed) * 0.012 + amt * 0.03 * Math.cos(2 * ph) + nod, (hd.yaw || 0) + drift, (hd.roll || 0) + shift * 0.02 * idle);
    // rosto
    let blinkAmt = 0;
    if (st.blink === true) blinkAmt = 1;
    else if (st.blink !== false) {
      const per = 3.4 + (seed % 1.3), f = ((t + seed) % per) / per;
      const d = f * per; if (d < 0.14) blinkAmt = Math.sin((d / 0.14) * Math.PI);
    }
    blinkAmt = Math.round(blinkAmt * 4) / 4;
    const talk = Math.round(clamp(st.talk || 0, 0, 1) * 5) / 5;
    const look = (st.look || [0, 0]).map((v) => Math.round(v * 8) / 8);
    const key = [st.expr || 'neutral', blinkAmt, talk, look.join(','), st.viseme || ''].join('|');
    if (key !== faceKey) {
      drawFace(fctx, FS, o, { expr: st.expr, blinkAmt, talk, look, viseme: st.viseme });
      faceTex.needsUpdate = true; faceKey = key;
    }
  }
  pose({});

  const STRIDE = 0.62 * S; // metros por passo (meio ciclo)
  return {
    group, root, head, hips, torso, chest, arms, legs, facePlane,
    hipHeight: HIP_Y * S, scale: S,
    pose,
    walkPhase: (dist) => (dist / STRIDE) * Math.PI,
    // Sombra "independente" (o tema): troca todos os materiais por preto chapado
    makeSilhouette(color = 0x07070b, opacity = 0.78) {
      const m = new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: true, depthFunc: THREE.LessDepth });
      group.traverse((n) => { if (n.isMesh) { n.material = m; n.castShadow = false; n.receiveShadow = false; } });
      facePlane.visible = false;
      return m;
    },
  };
}

// Achata um grupo no chão (y≈0) como sombra projetada pela direção da luz.
// lightDir: vetor apontando DA luz para o chão (ex.: [-0.5,-1,-0.4]).
export function flattenToGround(obj, lightDir = [-0.45, -1, -0.35], y = 0.012) {
  const [lx, ly, lz] = lightDir;
  const m = new THREE.Matrix4().set(
    1, -lx / ly, 0, 0,
    0, 0, 0, y,
    0, -lz / ly, 1, 0,
    0, 0, 0, 1,
  );
  obj.matrixAutoUpdate = false;
  obj.updateMatrix = function () {
    this.matrix.compose(this.position, this.quaternion, this.scale);
    this.matrix.premultiply(m);
  };
  obj.updateMatrix();
  return m;
}

// Sombra-decalque uniforme: a silhueta achatada é desenhada de cima numa máscara
// (render target) e aplicada num plano escuro no chão. Sem z-fighting, cor única.
// Uso: const sd = createShadowDecal(renderer, scene, [x,z], 8); ... sd.update() antes de render.
export function createShadowDecal(renderer, mainScene, center = [0, 0], size = 8, opts = {}) {
  // opts.wallZ: decalque numa parede virada para +Z em z = wallZ (center = [x, y]); senão, no chão (center = [x, z]).
  const res = opts.res || 1024;
  const rt = new THREE.WebGLRenderTarget(res, res);
  const maskScene = new THREE.Scene(); maskScene.background = new THREE.Color(0x000000);
  const cam = new THREE.OrthographicCamera(-size / 2, size / 2, size / 2, -size / 2, 0.01, 40);
  const wall = opts.wallZ !== undefined;
  if (wall) { cam.position.set(center[0], center[1], opts.wallZ + 20); cam.lookAt(center[0], center[1], opts.wallZ); }
  else { cam.position.set(center[0], 10, center[1]); cam.up.set(0, 0, -1); cam.lookAt(center[0], 0, center[1]); }
  const white = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const pmat = new THREE.MeshBasicMaterial({
    color: opts.color ?? 0x10121c, transparent: true, opacity: opts.opacity ?? 0.5, alphaMap: rt.texture, depthWrite: false,
    polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 });
  const plane = new THREE.Mesh(new THREE.PlaneGeometry(size, size), pmat);
  if (wall) plane.position.set(center[0], center[1], opts.wallZ + 0.01);
  else { plane.rotation.x = -Math.PI / 2; plane.position.set(center[0], opts.y ?? 0.09, center[1]); }
  plane.renderOrder = 1; mainScene.add(plane);
  return {
    plane, maskScene, rt, material: pmat,
    add(silhouetteGroup) {
      silhouetteGroup.traverse((n) => { if (n.isMesh) n.material = white; });
      maskScene.add(silhouetteGroup);
    },
    update() {
      maskScene.traverse((n) => { if (n.matrixAutoUpdate === false && n.updateMatrix) n.updateMatrix(); });
      maskScene.updateMatrixWorld(true);
      const prev = renderer.getRenderTarget();
      const tm = renderer.toneMapping; renderer.toneMapping = THREE.NoToneMapping;
      renderer.setRenderTarget(rt); renderer.clear(); renderer.render(maskScene, cam);
      renderer.setRenderTarget(prev); renderer.toneMapping = tm;
    },
  };
}
