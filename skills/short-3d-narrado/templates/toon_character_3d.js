// toon_character_3d.js — bonecos 3D toon (estilo "Historinhas em 3D"):
// cabeça esférica grande, olhos-bola com pálpebra, nariz redondo, boca vermelha,
// cabelo em calota 3D com mechas, barba/bigode/cavanhaque, membros cilíndricos articulados,
// sombreado em degraus (MeshToonMaterial) + contorno preto (casco invertido).
// Mesma interface do createBeanCharacter2D: { group, redraw(state) }.
import { THREE } from './corrida_hybrid_engine.js';

const INK = 0x15100f;

// ---------------------------------------------------------------- materiais
let _grad = null;
function gradientMap() {
  if (_grad) return _grad;
  const tones = [95, 150, 205, 240, 255];
  const data = new Uint8Array(tones.length * 4);
  tones.forEach((v, i) => data.set([v, v, v, 255], i * 4));
  _grad = new THREE.DataTexture(data, tones.length, 1, THREE.RGBAFormat);
  _grad.minFilter = _grad.magFilter = THREE.LinearFilter; // degraus suaves (estilo do reel)
  _grad.needsUpdate = true;
  return _grad;
}
const _toonCache = new Map();
export function toon(color, extra = {}) {
  const key = String(color) + JSON.stringify(extra);
  if (_toonCache.has(key)) return _toonCache.get(key);
  const m = new THREE.MeshToonMaterial({ color: new THREE.Color(color), gradientMap: gradientMap(), ...extra });
  _toonCache.set(key, m);
  return m;
}
const _outline = new Map();
function outlineMat(thick) {
  if (_outline.has(thick)) return _outline.get(thick);
  const m = new THREE.MeshBasicMaterial({ color: INK, side: THREE.BackSide });
  m.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>\n transformed += normal * ${thick.toFixed(4)};`);
  };
  m.customProgramCacheKey = () => 'ol' + thick;
  _outline.set(thick, m);
  return m;
}

// mesh com contorno
function part(geo, mat, { outline = 0.007, shadow = true } = {}) {
  const m = new THREE.Mesh(geo, mat);
  m.castShadow = shadow;
  if (outline > 0) {
    const o = new THREE.Mesh(geo, outlineMat(outline));
    o.raycast = () => {};
    m.add(o);
  }
  return m;
}
const sph = (r, w = 28, h = 20) => new THREE.SphereGeometry(r, w, h);
const cap = (r, len) => new THREE.CapsuleGeometry(r, len, 6, 16);

// ruído simples por vértice (mechas grossas)
function hash3(x, y, z) { const s = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453; return s - Math.floor(s); }

// ---------------------------------------------------------------- cabelo
// Calota: esfera em volta da cabeça; vértices abaixo da linha do cabelo entram na cabeça (somem).
function buildHair(R, style, color, seed) {
  const thick = { buzz: 1.025, curly: 1.05, balding_grey: 1.06 }[style] || 1.08;
  const geo = new THREE.SphereGeometry(R * thick, 96, 72);
  const p = geo.attributes.position, v = new THREE.Vector3();
  // linha do cabelo (y normalizado -1..1) na frente / lado / trás
  const L = {
    swept: [0.48, 0.05, -0.55], side_part: [0.46, 0.05, -0.55], fringe: [0.30, 0.0, -0.55],
    receding: [0.62, 0.10, -0.50], buzz: [0.52, 0.08, -0.45], curly: [0.42, 0.02, -0.55],
    balding_grey: [0.40, 0.05, -0.45], long: [0.40, -0.55, -0.95], braids: [0.46, 0.0, -0.9],
    senna_wavy: [0.42, 0.02, -0.6], cap: [0.4, 0.0, -0.5], senna: [0.6, 0.12, -0.62],
  }[style] || [0.46, 0.05, -0.55];
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    const n = v.clone().normalize();
    const front = Math.max(0, n.z), back = Math.max(0, -n.z);
    let lim = L[1] + (L[0] - L[1]) * Math.pow(front, 1.4) + (L[2] - L[1]) * Math.pow(back, 1.2) * 0.9;
    // costeletas e entradas
    if (style === 'receding') lim += 0.18 * Math.exp(-Math.pow((Math.abs(n.x) - 0.42) / 0.16, 2)) * front;
    // borda serrilhada (pontas das mechas)
    const ang = Math.atan2(n.x, n.z);
    lim += (style === 'buzz' ? 0.01 : 0.05) * Math.sin(ang * 14 + seed) * (0.5 + front);
    let r = 1;
    if (style === 'balding_grey' && n.y > 0.55 && front > 0.1) r = 0.78; // topo careca
    const k = Math.min(1, Math.max(0, (n.y - lim + 0.06) / 0.06)); // transição suave na linha do cabelo
    if (k <= 0) r = 0.78; // abaixo da linha: dentro da cabeça
    else {
      // volume das mechas
      const amp = style === 'buzz' ? 0.004 : style === 'curly' ? 0.05 : 0.028;
      const cl = Math.sin(ang * 9 + n.y * 6 + seed) * 0.5 + 0.5;
      r += amp * (cl * 0.7 + (Math.sin(n.x * 11 + seed) * Math.sin(n.z * 9 - n.y * 5) * 0.5 + 0.5) * 0.6);
      // topete para trás (swept) / repartido de lado (side_part) / franja
      if (style === 'swept' || style === 'senna_wavy') r += 0.10 * Math.max(0, n.y) * front;
      if (style === 'side_part') r += 0.08 * Math.max(0, n.y) * Math.max(0, n.x + 0.2) * (0.4 + front);
      if (style === 'fringe') r += 0.05 * front * Math.max(0, n.y);
      if (style === 'curly') r += 0.06 * Math.max(0, n.y);
      // Senna 1988: curto, repartido do lado esquerdo dele (x > 0 na tela = direita do boneco), volume ondulado para o outro lado
      if (style === 'senna') { r += 0.11 * Math.max(0, n.y) * (0.5 + front) * (n.x < 0.3 ? 1 : 0.35); r -= 0.035 * Math.exp(-Math.pow((n.x - 0.3) / 0.05, 2)) * Math.max(0, n.y) * (0.3 + front); r += 0.018 * Math.sin(n.z * 18 + n.x * 6) * Math.max(0, n.y); }
    }
    if (k > 0 && k < 1) r = 0.78 + (r - 0.78) * (k * k * (3 - 2 * k));
    v.multiplyScalar(r);
    p.setXYZ(i, v.x, v.y, v.z);
  }
  geo.computeVertexNormals();
  const g = new THREE.Group();
  g.add(part(geo, toon(color), { outline: 0.006 }));
  if (style === 'curly') {
    for (let i = 0; i < 26; i++) {
      const a = (i / 26) * Math.PI * 2, y = 0.35 + hash3(i, 1, 2) * 0.55;
      const rr = Math.sqrt(1 - y * y);
      const b = part(sph(R * 0.16, 12, 10), toon(color), { outline: 0.005 });
      b.position.set(Math.sin(a) * rr * R * 1.08, y * R * 1.08, Math.cos(a) * rr * R * 1.08 - 0.01);
      if (b.position.z > R * 0.55 && y < 0.6) continue;
      g.add(b);
    }
  }
  if (style === 'braids') {
    for (let i = -2; i <= 2; i++) {
      const b = part(cap(R * 0.07, R * 0.9), toon(color), { outline: 0.005 });
      b.position.set(i * R * 0.22, -R * 0.55, -R * 0.82); g.add(b);
    }
  }
  return g;
}

// barba: casca na metade de baixo/da frente do rosto
function buildBeard(R, type, color) {
  const g = new THREE.Group();
  if (!type) return g;
  if (type === 'full' || type === 'stubble' || type === 'goatee') {
    const geo = new THREE.SphereGeometry(R * (type === 'stubble' ? 1.012 : 1.05), 48, 32);
    const p = geo.attributes.position, v = new THREE.Vector3();
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i); const n = v.clone().normalize();
      let keep = type === 'stubble' ? (n.y < -0.5 + 0.35 * Math.max(0, 0.6 - n.z) && n.z > -0.15) : (n.y < -0.12 && n.z > -0.25);
      if (type === 'goatee') keep = n.y < -0.35 && n.z > 0.45 && Math.abs(n.x) < 0.38;
      // boca livre
      if (Math.abs(n.x) < 0.3 && n.y > -0.55 && n.y < -0.3 && n.z > 0.8 && type !== 'stubble') keep = false;
      if (!keep) v.multiplyScalar(0.9 / (type === 'stubble' ? 1.012 : 1.05));
      else if (type === 'full') v.multiplyScalar(1 + 0.02 * (Math.sin(n.x * 17) * Math.sin(n.y * 13) * 0.5 + 0.5));
      p.setXYZ(i, v.x, v.y, v.z);
    }
    geo.computeVertexNormals();
    const mat = type === 'stubble'
      ? new THREE.MeshToonMaterial({ color: new THREE.Color(color), gradientMap: gradientMap(), transparent: true, opacity: 0.26, depthWrite: false })
      : toon(color);
    g.add(part(geo, mat, { outline: type === 'stubble' ? 0 : 0.005 }));
  }
  if (type === 'full' || type === 'moustache' || type === 'goatee') {
    const mu = part(cap(R * 0.055, R * 0.32), toon(color), { outline: 0.004 });
    mu.rotation.z = Math.PI / 2; mu.position.set(0, -R * 0.33, R * 0.95); g.add(mu);
  }
  return g;
}

// ---------------------------------------------------------------- capacete
function helmetTexture(design) {
  const d = Array.isArray(design) ? { base: design[0], band: design[1], top: design[2] } : (design || {});
  const c = document.createElement('canvas'); c.width = 512; c.height = 256;
  const x = c.getContext('2d');
  x.fillStyle = d.base || '#f2f2f2'; x.fillRect(0, 0, 512, 256);
  if (d.top) { x.fillStyle = d.top; x.fillRect(0, 0, 512, 46); }
  if (d.band) { x.fillStyle = d.band; x.fillRect(0, 88, 512, 26); }
  if (d.stripe) { x.fillStyle = d.stripe; x.fillRect(0, 118, 512, 9); x.fillRect(0, 79, 512, 7); }
  if (d.pattern === 'oar') { // pás de remo (Graham/Damon Hill)
    x.fillStyle = d.oar || '#ffffff';
    for (let i = 0; i < 8; i++) { const cx = i * 64 + 32; x.fillRect(cx - 7, 0, 14, 70); }
  }
  if (d.pattern === 'arrow') { // seta lateral
    x.fillStyle = d.band || '#d61b1b';
    [128, 384].forEach((cx) => { x.beginPath(); x.moveTo(cx - 70, 150); x.lineTo(cx + 60, 128); x.lineTo(cx - 70, 106); x.closePath(); x.fill(); });
  }
  if (d.number) { x.fillStyle = d.numberColor || '#111'; x.font = '900 54px Arial'; x.textAlign = 'center'; x.fillText(String(d.number), 256, 60); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return t;
}
function buildHelmet(R, design) {
  const g = new THREE.Group();
  const shellGeo = new THREE.SphereGeometry(R * 1.2, 48, 32);
  shellGeo.scale(1, 1.05, 1.08);
  const shell = part(shellGeo, new THREE.MeshToonMaterial({ map: helmetTexture(design), gradientMap: gradientMap() }), { outline: 0.008 });
  // a textura começa nas costas: gira para a frente ficar em u=0.5
  shell.rotation.y = -Math.PI / 2;
  shell.position.y = -R * 0.04;
  g.add(shell);
  // viseira escura e brilhante
  const vis = new THREE.Mesh(
    new THREE.SphereGeometry(R * 1.215, 40, 12, Math.PI * 0.5 - 0.85, 1.7, Math.PI * 0.36, Math.PI * 0.2),
    new THREE.MeshPhysicalMaterial({ color: 0x0b0d12, roughness: 0.08, metalness: 0.6, clearcoat: 1, clearcoatRoughness: 0.03 })
  );
  vis.scale.set(1, 1.05, 1.08); vis.position.y = -R * 0.04; // phi = PI/2 é a frente (+z)
  g.add(vis);
  const visOl = new THREE.Mesh(vis.geometry, outlineMat(0.006)); visOl.scale.copy(vis.scale); visOl.position.copy(vis.position); g.add(visOl);
  // queixeira (abertura de ar) e bordo da viseira
  const chin = part(new THREE.BoxGeometry(R * 0.5, R * 0.1, R * 0.1), toon(0x1a1a1a), { outline: 0.004 });
  chin.position.set(0, -R * 0.62, R * 1.12); chin.rotation.x = 0.5; g.add(chin);
  return g;
}

// ---------------------------------------------------------------- bandeira no peito
function flagTexture(code) {
  const c = document.createElement('canvas'); c.width = 96; c.height = 64; const x = c.getContext('2d');
  const bands = {
    DE: ['h', '#111', '#d00', '#fc0'], NL: ['h', '#ae1c28', '#fff', '#21468b'], AT: ['h', '#ed2939', '#fff', '#ed2939'],
    FR: ['v', '#0055a4', '#fff', '#ef4135'], IT: ['v', '#009246', '#fff', '#ce2b37'], MX: ['v', '#006847', '#fff', '#ce1126'],
    CA: ['v', '#d52b1e', '#fff', '#d52b1e'], ES: ['h', '#aa151b', '#f1bf00', '#aa151b'], FI: ['h', '#fff', '#003580', '#fff'], BE: ['v', '#111', '#fdda24', '#ef3340'],
  };
  if (code === 'BR') { x.fillStyle = '#009c3b'; x.fillRect(0, 0, 96, 64); x.fillStyle = '#ffdf00'; x.beginPath(); x.moveTo(48, 6); x.lineTo(90, 32); x.lineTo(48, 58); x.lineTo(6, 32); x.fill(); x.fillStyle = '#002776'; x.beginPath(); x.arc(48, 32, 13, 0, 7); x.fill(); }
  else if (code === 'GB') { x.fillStyle = '#012169'; x.fillRect(0, 0, 96, 64); x.strokeStyle = '#fff'; x.lineWidth = 12; x.beginPath(); x.moveTo(0, 0); x.lineTo(96, 64); x.moveTo(96, 0); x.lineTo(0, 64); x.stroke(); x.strokeStyle = '#c8102e'; x.lineWidth = 4; x.stroke(); x.fillStyle = '#fff'; x.fillRect(38, 0, 20, 64); x.fillRect(0, 22, 96, 20); x.fillStyle = '#c8102e'; x.fillRect(42, 0, 12, 64); x.fillRect(0, 26, 96, 12); }
  else if (bands[code]) { const [o, ...cs] = bands[code]; cs.forEach((col, i) => { x.fillStyle = col; o === 'h' ? x.fillRect(0, i * 64 / 3, 96, 64 / 3 + 1) : x.fillRect(i * 32, 0, 33, 64); }); }
  else return null;
  if (code === 'MX') { x.fillStyle = '#8a5a2b'; x.beginPath(); x.arc(48, 32, 8, 0, 7); x.fill(); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

// ---------------------------------------------------------------- personagem
export function createToonCharacter3D(opts = {}) {
  const {
    skin = '#E9BE9A',
    hairColor = '#3a2416', hairStyle = 'side_part',
    beard = false, stubble = false, beardColor = null, // beard: true|'full'|'moustache'|'goatee'
    suitPrimary = '#132968', suitSecondary = '#D91E26', suitStripe = '#FFFFFF',
    glove = null, shoes = '#f2f2f2',
    flag = null, heightMeters = 1.75,
    faceShape = 'oval', nose = 'button', ears = true, eyeScale = 1, brows = 9, glasses = false,
    browY = 0, chin = null, lipColor = 0xb3262e, suitChevron = null, headset = null, pants = null, outfit = 'suit', cheeks = 0,
    helmet = null, // desenho do capacete: [base, faixa, topo] ou {base, band, top, stripe, pattern:'oar'|'arrow', number}
    seed = 1,
  } = opts;

  const R = 0.2; // raio da cabeça (personagem de 1,75 m)
  const group = new THREE.Group();
  const body = new THREE.Group(); body.scale.setScalar(heightMeters / 1.75); group.add(body);
  const mSkin = toon(skin), mSuit = toon(suitPrimary), mSuit2 = toon(suitSecondary), mStripe = toon(suitStripe);
  const mGlove = toon(glove || suitSecondary), mShoe = toon(shoes), mInk = toon(INK);
  const skinDark = new THREE.Color(skin).multiplyScalar(0.8);

  // --- pernas
  const hipY = 0.86;
  const legs = [-1, 1].map((s) => {
    const hip = new THREE.Group(); hip.position.set(s * 0.1, hipY, 0); body.add(hip);
    const mLeg = pants ? toon(pants) : mSuit;
    const thigh = part(cap(0.078, 0.3), mLeg); thigh.position.y = -0.19; hip.add(thigh);
    const knee = new THREE.Group(); knee.position.y = -0.4; hip.add(knee);
    const shin = part(cap(0.072, 0.3), mLeg); shin.position.y = -0.19; knee.add(shin);
    const shoe = part(sph(0.1, 20, 14), mShoe); shoe.scale.set(0.95, 0.62, 1.45); shoe.position.set(0, -0.41, 0.05); knee.add(shoe);
    const sole = part(new THREE.CylinderGeometry(0.09, 0.09, 0.025, 20), toon(0x9a9a9a), { outline: 0 }); sole.scale.set(1, 1, 1.5); sole.position.set(0, -0.455, 0.05); knee.add(sole);
    return { hip, knee };
  });

  // --- tronco
  const torso = new THREE.Group(); torso.position.y = hipY; body.add(torso);
  const tGeo = cap(0.19, 0.3); tGeo.scale(1.08, 1, 0.78);
  const trunk = part(tGeo, mSuit); trunk.position.y = 0.27; torso.add(trunk);
  const band = part(new THREE.CylinderGeometry(0.2, 0.2, 0.1, 32, 1, true), mSuit2, { outline: 0.004 });
  band.scale.set(1.08, 1, 0.8); band.position.y = 0.4; torso.add(band);
  const stripe = part(new THREE.CylinderGeometry(0.203, 0.203, 0.022, 32, 1, true), mStripe, { outline: 0 });
  stripe.scale.set(1.08, 1, 0.8); stripe.position.y = 0.335; torso.add(stripe);
  const belt = part(new THREE.CylinderGeometry(0.195, 0.195, 0.05, 32, 1, true), mSuit2, { outline: 0.004 });
  belt.scale.set(1.08, 1, 0.8); belt.position.y = 0.06; torso.add(belt);
  const collar = part(new THREE.TorusGeometry(0.085, 0.025, 10, 24), mSuit2, { outline: 0.004 });
  collar.rotation.x = Math.PI / 2; collar.position.y = 0.6; torso.add(collar);
  if (outfit === 'shirt') { band.visible = stripe.visible = false; belt.material = toon(pants || '#1c1f26');
    // gola de camisa (duas abas) e botões
    [-1, 1].forEach((s) => { const c = part(new THREE.BoxGeometry(0.09, 0.012, 0.07), mSuit, { outline: 0.003 }); c.position.set(s * 0.05, 0.6, 0.1); c.rotation.set(0.6, s * 0.5, s * 0.4); torso.add(c); });
    for (let k = 0; k < 4; k++) { const b = new THREE.Mesh(sph(0.009, 8, 6), toon(0xdddddd)); b.position.set(0, 0.52 - k * 0.1, 0.152 - k * 0.002); torso.add(b); } }
  // flecha (chevron) no peito do macacão, estilo McLaren 1988 (sem marca)
  if (suitChevron) { const mC = toon(suitChevron);
    [-1, 1].forEach((s) => { const bar = part(new THREE.BoxGeometry(0.2, 0.06, 0.02), mC, { outline: 0.003 }); bar.position.set(s * 0.08, 0.42, 0.146); bar.rotation.set(0, s * 0.42, -s * 0.5); torso.add(bar); }); }
  const ft = flag && flagTexture(flag);
  if (ft) { const fp = new THREE.Mesh(new THREE.PlaneGeometry(0.075, 0.05), new THREE.MeshBasicMaterial({ map: ft })); fp.position.set(-0.09, 0.47, 0.158); fp.rotation.y = -0.3; torso.add(fp); }

  // --- braços
  const arms = [-1, 1].map((s) => {
    const sh = new THREE.Group(); sh.position.set(s * 0.235, 0.55, 0); torso.add(sh);
    const ua = part(cap(0.062, 0.2), mSuit); ua.position.y = -0.14; sh.add(ua);
    const el = new THREE.Group(); el.position.y = -0.29; sh.add(el);
    const fa = part(cap(0.056, 0.18), mSuit); fa.position.y = -0.12; el.add(fa);
    const cuff = part(new THREE.CylinderGeometry(0.062, 0.062, 0.04, 16), mSuit2, { outline: 0.003 }); cuff.position.y = -0.23; el.add(cuff);
    const hand = new THREE.Group(); hand.position.y = -0.29; el.add(hand);
    const palm = part(sph(0.066, 18, 14), mGlove); palm.scale.set(1, 1.1, 0.85); hand.add(palm);
    const thumb = part(sph(0.028, 10, 8), mGlove, { outline: 0.003 }); thumb.position.set(-s * 0.05, 0.02, 0.03); hand.add(thumb);
    return { sh, el, hand };
  });

  // --- cabeça
  const neck = part(new THREE.CylinderGeometry(0.06, 0.07, 0.12, 16), mSkin, { outline: 0.004 }); neck.position.y = 0.63; torso.add(neck);
  const head = new THREE.Group(); head.position.y = 0.68; torso.add(head);
  const face = new THREE.Group(); face.position.y = R * 0.95; head.add(face);
  const hs = { oval: [1, 1.04, 0.96], jaw: [1.03, 1.03, 0.97], round: [1.07, 0.98, 1], long: [0.95, 1.12, 0.95] }[faceShape] || [1, 1, 1];
  const skull = part(sph(R, 72, 54), mSkin); skull.scale.set(...hs); face.add(skull);
  if (faceShape === 'jaw') { const j = part(sph(R * 0.72, 28, 20), mSkin, { outline: 0.006 }); j.scale.set(1.15, 0.7, 0.95); j.position.set(0, -R * 0.45, R * 0.12); face.add(j); }
  if (ears) [-1, 1].forEach((s) => { const e = part(sph(R * 0.2, 16, 12), toon(skinDark), { outline: 0.004 }); e.scale.set(0.55, 1, 0.8); e.position.set(s * R * 0.98 * hs[0], -R * 0.05, -R * 0.05); face.add(e); });

  const features = new THREE.Group(); face.add(features); // escondido quando de capacete
  const eyes = [-1, 1].map((s) => {
    const eg = new THREE.Group(); eg.position.set(s * R * 0.37, R * 0.1, R * 0.84); eg.scale.set(eyeScale * 1, eyeScale * 1.12, 0.72); features.add(eg);
    const ball = part(sph(R * 0.29, 24, 18), toon(0xfbfbfb, { emissive: 0x3a3a3a }), { outline: 0.005 }); eg.add(ball);
    const pupil = new THREE.Mesh(sph(R * 0.12, 16, 12), new THREE.MeshBasicMaterial({ color: 0x0c0c0c }));
    pupil.position.z = R * 0.25; pupil.scale.set(1.15, 1.15, 0.6); eg.add(pupil);
    const glint = new THREE.Mesh(sph(R * 0.035, 8, 6), new THREE.MeshBasicMaterial({ color: 0xffffff })); glint.position.set(R * 0.05, R * 0.06, R * 0.31); eg.add(glint);
    const lidGeo = new THREE.SphereGeometry(R * 0.305, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2);
    const lid = part(lidGeo, mSkin, { outline: 0 }); eg.add(lid);
    const brow = part(cap(R * 0.05 * brows / 9, R * 0.32), toon(hairColor), { outline: 0.003 });
    brow.rotation.z = Math.PI / 2; brow.position.set(s * R * 0.37, R * 0.42, R * 0.86 + R * 0.2 * eyeScale); features.add(brow);
    return { eg, pupil, lid, brow, s };
  });
  const noseM = part(sph(R * (nose === 'long' ? 0.14 : 0.15), 18, 14), toon(skinDark), { outline: 0.005 });
  noseM.position.set(0, -R * 0.12, R * 0.98); if (nose === 'long') noseM.scale.set(0.85, 1.35, 1.1); features.add(noseM);
  // narizes de gente real: ponte + ponta
  if (nose === 'senna' || nose === 'prost' || nose === 'roman') {
    const big = nose === 'prost' ? 1.25 : 1; const bridge = part(cap(R * 0.075 * big, R * 0.3 * big), toon(skin), { outline: 0.004 });
    bridge.position.set(0, R * 0.02, R * 1.0); bridge.rotation.x = nose === 'prost' ? -0.5 : -0.35; features.add(bridge);
    noseM.scale.set(0.8 * big, 0.95 * big, 1.05 * big); noseM.position.set(0, -R * (nose === 'prost' ? 0.2 : 0.16), R * (nose === 'prost' ? 1.08 : 1.02));
    if (nose === 'prost') { const bump = part(sph(R * 0.07, 12, 10), toon(skin), { outline: 0.003 }); bump.position.set(R * 0.02, R * 0.05, R * 1.08); features.add(bump); }
    [-1, 1].forEach((s) => { const al = part(sph(R * 0.06 * big, 10, 8), toon(skinDark), { outline: 0.003 }); al.position.set(s * R * 0.1 * big, -R * 0.2 * big, R * 0.97); features.add(al); }); }
  if (chin === 'strong') { const ch = part(sph(R * 0.32, 20, 16), mSkin, { outline: 0.005 }); ch.scale.set(1.1, 0.75, 0.7); ch.position.set(0, -R * 0.78, R * 0.6); face.add(ch);
    const cl = new THREE.Mesh(cap(R * 0.012, R * 0.08), toon(skinDark)); cl.position.set(0, -R * 0.86, R * 0.83); features.add(cl); }
  if (cheeks) [-1, 1].forEach((s) => { const ck = part(sph(R * 0.22, 14, 10), mSkin, { outline: 0 }); ck.position.set(s * R * 0.55, -R * 0.12, R * 0.68); ck.scale.set(1, 0.7 + cheeks * 0.2, 0.6); face.add(ck); });

  // boca
  const mouth = new THREE.Group(); mouth.position.set(0, -R * 0.45, R * 0.9); mouth.rotation.x = -0.35; features.add(mouth);
  const mLip = toon(lipColor);
  const inner = new THREE.Mesh(sph(R * 0.17, 18, 12), new THREE.MeshBasicMaterial({ color: 0x3a0b0e })); inner.scale.set(1.2, 0.4, 0.4); mouth.add(inner);
  const lipU = part(cap(R * 0.07, R * 0.2), mLip, { outline: 0.003 }); lipU.rotation.z = Math.PI / 2; mouth.add(lipU);
  const lipL = part(cap(R * 0.08, R * 0.18), mLip, { outline: 0.003 }); lipL.rotation.z = Math.PI / 2; mouth.add(lipL);
  const smile = part(new THREE.TorusGeometry(R * 0.2, R * 0.05, 8, 20, Math.PI), mLip, { outline: 0.003 });
  smile.rotation.z = Math.PI; smile.position.y = R * 0.12; mouth.add(smile);

  // cabelo, barba, óculos, extras
  const hairG = buildHair(R, hairStyle, hairColor, seed); hairG.scale.set(...hs); face.add(hairG);
  const bType = beard === true ? 'full' : beard || (stubble ? 'stubble' : null);
  const beardG = buildBeard(R, bType, beardColor || hairColor); beardG.scale.set(...hs); features.add(beardG);
  if (glasses) {
    [-1, 1].forEach((s) => { const r = part(new THREE.TorusGeometry(R * 0.27, R * 0.03, 8, 24), mInk, { outline: 0 }); r.position.set(s * R * 0.37, R * 0.1, R * 1.07); features.add(r); });
    const br = new THREE.Mesh(new THREE.BoxGeometry(R * 0.2, R * 0.04, R * 0.04), mInk); br.position.set(0, R * 0.12, R * 1.08); features.add(br);
  }
  const tears = [-1, 1].map((s) => { const t = part(sph(R * 0.07, 10, 8), toon(0x6fc3ff), { outline: 0.003 }); t.scale.set(0.8, 1.3, 0.8); t.position.set(s * R * 0.45, -R * 0.2, R * 0.9); features.add(t); return t; });
  const bandage = part(new THREE.TorusGeometry(R * 1.04, R * 0.1, 10, 40), toon(0xf6f6f6), { outline: 0.004 }); bandage.rotation.x = Math.PI / 2 - 0.15; bandage.position.y = R * 0.42; face.add(bandage);
  const capG = new THREE.Group(); face.add(capG);
  // fone de rádio do chefe de equipe
  const hsG = new THREE.Group(); face.add(hsG);
  if (headset) { const hm = toon(headset); const arc = part(new THREE.TorusGeometry(R * 1.1, R * 0.06, 8, 30, Math.PI), hm, { outline: 0.003 }); arc.position.y = 0; hsG.add(arc);
    [-1, 1].forEach((s) => { const cup_ = part(new THREE.CylinderGeometry(R * 0.28, R * 0.28, R * 0.18, 20), hm, { outline: 0.004 }); cup_.rotation.z = Math.PI / 2; cup_.position.set(s * R * 1.08, -R * 0.05, 0); hsG.add(cup_); });
    const mic = part(cap(R * 0.03, R * 0.7), toon(0x222222), { outline: 0.002 }); mic.position.set(R * 0.8, -R * 0.45, R * 0.55); mic.rotation.set(0, -0.6, 1.2); hsG.add(mic); }
  const capTop = part(new THREE.SphereGeometry(R * 1.1, 32, 16, 0, Math.PI * 2, 0, Math.PI * 0.45), toon(0xd61b1b)); capTop.position.y = R * 0.06; capG.add(capTop);
  const brim = part(new THREE.CylinderGeometry(R * 0.6, R * 0.6, R * 0.05, 24, 1, false, -Math.PI / 2, Math.PI), toon(0xd61b1b), { outline: 0.004 });
  brim.scale.set(1.05, 1, 1.25); brim.position.set(0, R * 0.38, R * 0.75); capG.add(brim);
  const helmG = helmet ? buildHelmet(R, helmet) : null; if (helmG) face.add(helmG);
  // capacete na mão (debaixo do braço)
  const handHelm = helmet ? buildHelmet(R, helmet) : null;
  if (handHelm) { handHelm.scale.setScalar(0.8); handHelm.position.set(0.16, 0.08, 0.1); arms[1].hand.add(handHelm); }
  const trophy = new THREE.Group();
  { const gold = new THREE.MeshPhysicalMaterial({ color: 0xe8b830, metalness: 1, roughness: 0.22 });
    const cup = part(new THREE.CylinderGeometry(0.09, 0.04, 0.16, 24), gold, { outline: 0.004 }); cup.position.y = 0.2; trophy.add(cup);
    const st = part(new THREE.CylinderGeometry(0.02, 0.02, 0.1, 12), gold, { outline: 0.003 }); st.position.y = 0.08; trophy.add(st);
    const bs = part(new THREE.CylinderGeometry(0.06, 0.07, 0.04, 20), gold, { outline: 0.003 }); bs.position.y = 0.02; trophy.add(bs); }
  arms[1].hand.add(trophy);

  // sombra de contato
  const shadow = new THREE.Mesh(new THREE.CircleGeometry(0.34, 24), new THREE.MeshBasicMaterial({ color: 0x05070c, transparent: true, opacity: 0.35, depthWrite: false }));
  shadow.rotation.x = -Math.PI / 2; shadow.position.y = 0.012; shadow.scale.set(1, 0.75, 1); body.add(shadow);

  // ---------------------------------------------------------------- pose / expressão
  const EX = {
    //            lid  browY browRot mouth
    focused:  [0.36, 0.00, -0.18, 'flat'],
    neutral:  [0.18, 0.00, 0.00, 'flat'],
    happy:    [0.22, 0.05, 0.10, 'smile'],
    smirk:    [0.32, 0.03, 0.05, 'smirk'],
    shocked:  [0.00, 0.10, 0.12, 'o'],
    angry:    [0.40, -0.05, -0.38, 'frown'],
    sad:      [0.42, 0.02, 0.32, 'frown'],
    shout:    [0.30, -0.04, -0.32, 'shout'],
    strained: [0.60, -0.04, -0.30, 'shout'],
  };
  const lidRot = (k) => -1.3 + k * (1.3 + Math.PI / 2);

  function redraw(state = {}) {
    const {
      expr = 'focused', blink = false, armL = -0.25, armR = 0.25, elbowL = 0.15, elbowR = 0.15,
      walk = 0, talk = 0, tears: tr = false, bandage: bd = false, cap: cp = null,
      holdingTrophy = false, helmetOn = false, helmetInHand = false,
      headYaw = 0, headTilt = 0, look = 0,
    } = state;
    const [lid, by, brot, mshape] = EX[expr] || EX.focused;
    eyes.forEach((e) => {
      e.lid.rotation.x = lidRot(blink ? 1 : lid);
      e.pupil.position.x = look * R * 0.08;
      e.brow.position.y = R * (0.42 + (eyeScale - 1) * 0.3 + by + browY);
      e.brow.rotation.z = Math.PI / 2 + e.s * -brot;
    });
    // boca: lip-sync (talk) por cima da expressão
    let open = { o: 0.75, shout: 0.95 }[mshape] || 0;
    if (talk > 0) open = Math.max(open, 0.15 + talk * 0.85);
    const smiling = (mshape === 'smile' || mshape === 'smirk') && talk <= 0.05;
    smile.visible = smiling || mshape === 'frown';
    smile.rotation.z = mshape === 'frown' ? 0 : Math.PI;
    smile.position.y = mshape === 'frown' ? -R * 0.12 : R * 0.12;
    mouth.rotation.z = mshape === 'smirk' ? 0.25 : 0;
    const lipsOn = !smile.visible;
    lipU.visible = lipL.visible = lipsOn; inner.visible = lipsOn && open > 0.05;
    const w = mshape === 'shout' ? 1.25 : mshape === 'o' ? 0.75 : 1;
    lipU.position.y = R * (0.03 + open * 0.13); lipL.position.y = -R * (0.03 + open * 0.13);
    lipU.scale.set(1, w, 1); lipL.scale.set(1, w, 1);
    inner.scale.set(1.2 * w, 0.15 + open * 0.95, 0.4);

    // braços (mesma convenção do boneco 2D: armL negativo/armR positivo = abre/levanta)
    arms[0].sh.rotation.set(0, 0, armL); arms[1].sh.rotation.set(0, 0, armR);
    arms[0].el.rotation.set(-elbowL, 0, 0); arms[1].el.rotation.set(-elbowR, 0, 0);
    // caminhada
    const sw = walk ? Math.sin(walk) : 0;
    legs[0].hip.rotation.x = sw * 0.55; legs[1].hip.rotation.x = -sw * 0.55;
    legs[0].knee.rotation.x = walk ? Math.max(0, Math.cos(walk)) * 0.7 : 0;
    legs[1].knee.rotation.x = walk ? Math.max(0, -Math.cos(walk)) * 0.7 : 0;
    if (walk) { arms[0].sh.rotation.x = -sw * 0.45; arms[1].sh.rotation.x = sw * 0.45; }
    torso.position.y = hipY + (walk ? Math.abs(Math.cos(walk)) * 0.025 : 0);

    head.rotation.set(headTilt * 0.5, headYaw, headTilt * 0.3);
    tears.forEach((t) => (t.visible = !!tr));
    bandage.visible = !!bd;
    capG.visible = !!cp; if (cp) { capTop.material = toon(cp); brim.material = toon(cp); }
    trophy.visible = !!holdingTrophy;
    const hOn = !!(helmG && helmetOn);
    if (helmG) helmG.visible = hOn;
    features.visible = !hOn; hairG.visible = !hOn && !cp; skull.visible = true; hsG.visible = !hOn && !!state.headsetOn;
    if (handHelm) handHelm.visible = !!helmetInHand && !hOn && !holdingTrophy;
  }

  redraw({});
  return { group, redraw, head, arms, legs };
}
