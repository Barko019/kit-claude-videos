// blocky_city_3d.js — bairro procedural no estilo "cidade de blocos" (casas de brinquedo, cores
// pastel, janelas com moldura/cortina/peitoril, telhado de duas águas, cercas, árvores, ruas).
// Tudo primitiva + cor por vértice, juntado em poucas malhas (leve para render longo).
// Uso:
//   import { createCity } from '/__skill__/blocky_city_3d.js';
//   const city = createCity({ seed: 7 });
//   city.house({ x: 10, z: 8, face: -1, W: 8, D: 6.5, floors: 2, wall: '#f6d9c4', roof: '#d0473b' });
//   city.road(...); city.tree(x, z); ...
//   const g = city.build(); scene.add(g);            // junta tudo
//   city.setNight(true) // janelas acesas aleatórias + postes
// Frente de cada casa = +z local; face: +1 olha para +z, -1 olha para -z.
import { THREE } from './corrida_hybrid_engine.js';
import { mergeGeometries } from './vendor/BufferGeometryUtils.js';

const _m4 = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _v = new THREE.Vector3(), _s = new THREE.Vector3(1, 1, 1);
const col = (c) => new THREE.Color(c);

function rng(seed) { let s = seed >>> 0 || 1; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }

export const PALETA = {
  paredes: ['#f7dcc6', '#cfe7f6', '#f6cbd7', '#d8efcd', '#fff0bf', '#e3dbf8', '#fde2b8', '#c9ece6', '#f3f0ea', '#ffd6c2'],
  telhados: ['#d24a3c', '#c8433a', '#b5402f', '#8a4a32', '#d24a3c', '#2f68c9', '#3a3f4f', '#8a5a3c', '#c8553d', '#2f9e78'],
  portas: ['#7a4b2c', '#c0392b', '#2f68c9', '#2f8f63', '#f0c03a', '#3b3f4a', '#ffffff'],
  persianas: ['#2f68c9', '#2f8f63', '#c0392b', '#3b3f4a', '#ffffff', '#8a5a3c'],
  cortinas: ['#ffffff', '#f7e9c8', '#ffd1dc', '#d4e8ff', '#e9ffd9', '#fff3b0'],
  carros: ['#e74c3c', '#3498db', '#f1c40f', '#ecf0f1', '#2ecc71', '#34495e', '#e67e22', '#9b59b6'],
};

export function createCity(opts = {}) {
  const R = rng(opts.seed ?? 7);
  const pick = (a) => a[Math.floor(R() * a.length)];
  const buckets = new Map();
  const mats = {
    solid: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.82 }),
    glass: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.08, metalness: 0.45 }),
    lit: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.15, metalness: 0.2, emissive: 0xffc06a, emissiveIntensity: 0 }),
    lamp: new THREE.MeshStandardMaterial({ color: 0xfff2d2, roughness: 0.4, emissive: 0xffcf86, emissiveIntensity: 0 }),
    leaves: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, flatShading: true }),
    road: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95 }),
  };
  // vento nas folhas (desloca vértices pela posição no mundo)
  const wind = { value: 0 };
  mats.leaves.onBeforeCompile = (sh) => {
    sh.uniforms.uWind = wind;
    sh.vertexShader = 'uniform float uWind;\n' + sh.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\n float hW = max(0.0, position.y - 1.4);\n transformed.x += sin(uWind * 1.3 + position.x * 0.35 + position.z * 0.21) * 0.05 * hW;\n transformed.z += cos(uWind * 1.1 + position.z * 0.31) * 0.035 * hW;');
  };
  const sombra = { solid: true, glass: false, lit: false, lamp: false, leaves: true, road: false };
  const recebe = { solid: true, glass: true, lit: true, lamp: false, leaves: true, road: true };

  // pilha de referenciais (casa → parede → janela)
  const stack = [new THREE.Matrix4()];
  const top = () => stack[stack.length - 1];
  function push(x, y, z, ry = 0, rx = 0, rz = 0) {
    _e.set(rx, ry, rz); _q.setFromEuler(_e); _v.set(x, y, z);
    stack.push(top().clone().multiply(new THREE.Matrix4().compose(_v, _q, _s)));
  }
  const pop = () => stack.pop();

  function put(key, geo, color) {
    let g = geo.index ? geo.toNonIndexed() : geo.clone();
    for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal') g.deleteAttribute(k);
    g.applyMatrix4(top());
    const c = col(color), n = g.attributes.position.count, a = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { a[i * 3] = c.r; a[i * 3 + 1] = c.g; a[i * 3 + 2] = c.b; }
    g.setAttribute('color', new THREE.BufferAttribute(a, 3));
    if (!buckets.has(key)) buckets.set(key, []);
    buckets.get(key).push(g);
  }
  const _box = new Map();
  function boxGeo(w, h, d) { const k = w + '|' + h + '|' + d; if (!_box.has(k)) _box.set(k, new THREE.BoxGeometry(w, h, d)); return _box.get(k); }
  // caixa no referencial atual
  function box(key, w, h, d, color, x = 0, y = 0, z = 0, ry = 0, rx = 0, rz = 0) {
    push(x, y, z, ry, rx, rz); put(key, boxGeo(w, h, d), color); pop();
  }
  function cyl(key, rt, rb, h, color, x, y, z, seg = 10) { push(x, y, z); put(key, new THREE.CylinderGeometry(rt, rb, h, seg), color); pop(); }
  function blob(key, r, color, x, y, z, sy = 1) { push(x, y, z); const g = new THREE.IcosahedronGeometry(r, 1); g.scale(1, sy, 1); put(key, g, color); pop(); }

  // ------------------------------------------------------------ janela (no plano da parede, olhando +z)
  function janela(w, h, o = {}) {
    const lit = R() < (o.litChance ?? 0.45);
    const tint = o.tint ?? '#7fb8dc';
    box(o.mat ?? (lit ? 'lit' : 'glass'), w, h, 0.04, tint, 0, 0, 0.02);
    // reflexo desenhado no vidro
    box('solid', w * 0.42, 0.05, 0.01, '#e8f6ff', -w * 0.1, h * 0.12, 0.045, 0, 0, 0.75);
    box('solid', w * 0.22, 0.035, 0.01, '#e8f6ff', w * 0.04, -h * 0.02, 0.045, 0, 0, 0.75);
    const cc = o.cortina ?? pick(PALETA.cortinas);
    if (o.cortinas ?? R() < 0.5) {
      const ab = 0.22 + R() * 0.12;
      box('solid', w * ab, h * 0.94, 0.02, cc, -w / 2 + w * ab / 2, -h * 0.02, 0.05);
      box('solid', w * ab, h * 0.94, 0.02, cc, w / 2 - w * ab / 2, -h * 0.02, 0.05);
      box('solid', w, 0.13, 0.03, cc, 0, h / 2 - 0.08, 0.055);
    }
    const fr = o.moldura ?? '#ffffff';
    box('solid', w + 0.22, 0.11, 0.13, fr, 0, h / 2 + 0.055, 0.065);
    box('solid', w + 0.22, 0.11, 0.13, fr, 0, -h / 2 - 0.055, 0.065);
    box('solid', 0.11, h, 0.13, fr, -w / 2 - 0.055, 0, 0.065);
    box('solid', 0.11, h, 0.13, fr, w / 2 + 0.055, 0, 0.065);
    box('solid', 0.06, h, 0.07, fr, 0, 0, 0.075);
    box('solid', w, 0.06, 0.07, fr, 0, h * 0.08, 0.075);
    box('solid', w + 0.42, 0.09, 0.3, fr, 0, -h / 2 - 0.14, 0.15); // peitoril
    if (o.persiana) {
      const sw = w * 0.46;
      for (const s of [-1, 1]) {
        box('solid', sw, h + 0.14, 0.05, o.persiana, s * (w / 2 + 0.14 + sw / 2), 0, 0.04);
        for (let i = 1; i < 6; i++) box('solid', sw * 0.8, 0.03, 0.02, new THREE.Color(o.persiana).multiplyScalar(0.7).getStyle(), s * (w / 2 + 0.14 + sw / 2), -h / 2 + (h + 0.14) * i / 6, 0.07);
      }
    }
    if (o.floreira) {
      box('solid', w + 0.1, 0.24, 0.26, o.floreira, 0, -h / 2 - 0.34, 0.2);
      for (let i = 0; i < 5; i++) blob('leaves', 0.11, pick(['#3f9e4a', '#e85a8a', '#f2c43a', '#ff7d4d', '#3f9e4a']), -w / 2 + 0.12 + i * (w - 0.24) / 4, -h / 2 - 0.18, 0.2);
    }
    return lit;
  }

  // ------------------------------------------------------------ casa
  function house(p) {
    const W = p.W ?? 8, D = p.D ?? 6.5, floors = p.floors ?? (R() < 0.55 ? 2 : 1), FH = 2.85;
    const wall = p.wall ?? pick(PALETA.paredes), roof = p.roof ?? pick(PALETA.telhados);
    const trim = p.trim ?? '#ffffff', base = p.base ?? '#9aa0aa';
    const per = p.persiana === undefined ? (R() < 0.5 ? pick(PALETA.persianas) : null) : p.persiana;
    const flo = R() < 0.4 ? pick(['#8a5a3c', '#ffffff', '#3b3f4a']) : null;
    const H = floors * FH, y0 = 0.35;
    push(p.x, 0, p.z, p.face === -1 ? Math.PI : (p.ry ?? 0));
    box('solid', W + 0.14, y0, D + 0.14, base, 0, y0 / 2, 0);
    box('solid', W, H, D, wall, 0, y0 + H / 2, 0);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) box('solid', 0.2, H, 0.2, trim, sx * W / 2, y0 + H / 2, sz * D / 2);
    if (floors > 1) box('solid', W + 0.1, 0.14, D + 0.1, trim, 0, y0 + FH, 0);
    box('solid', W + 0.1, 0.16, D + 0.1, trim, 0, y0 + H, 0);
    // telhado de duas águas (cumeeira ao longo de x)
    const wt = y0 + H + 0.08, pitch = p.pitch ?? (0.52 + R() * 0.18), ov = 0.5, hz = D / 2 + ov;
    const rise = (D / 2) * Math.tan(pitch), topY = wt + rise;
    const len = hz / Math.cos(pitch), rw = W + 0.8;
    for (const s of [1, -1]) {
      box('solid', rw, 0.22, len, roof, 0, topY - (hz / 2) * Math.tan(pitch) + 0.11, s * hz / 2, 0, s * pitch);
      // fiadas de telha
      for (let i = 1; i < 5; i++) {
        const f = i / 5, zz = s * hz * f, yy = topY - hz * f * Math.tan(pitch) + 0.24;
        box('solid', rw, 0.05, 0.08, new THREE.Color(roof).multiplyScalar(0.78).getStyle(), 0, yy, zz, 0, s * pitch);
      }
    }
    box('solid', rw + 0.04, 0.2, 0.34, new THREE.Color(roof).multiplyScalar(0.8).getStyle(), 0, topY + 0.14, 0);
    // empenas (triângulos de parede)
    const tri = new THREE.Shape([new THREE.Vector2(-D / 2, 0), new THREE.Vector2(D / 2, 0), new THREE.Vector2(0, rise)]);
    for (const s of [-1, 1]) { push(s * W / 2, wt - 0.02, 0, s * Math.PI / 2); put('solid', new THREE.ShapeGeometry(tri), wall); pop(); }
    // janelinha redonda na empena
    if (R() < 0.5) for (const s of [-1, 1]) { push(s * (W / 2 + 0.01), wt + rise * 0.38, 0, s * Math.PI / 2); box(R() < 0.4 ? 'lit' : 'glass', 0.55, 0.55, 0.04, '#7fb8dc', 0, 0, 0.02); box('solid', 0.75, 0.1, 0.1, trim, 0, 0.32, 0.05); box('solid', 0.75, 0.1, 0.1, trim, 0, -0.32, 0.05); box('solid', 0.1, 0.55, 0.1, trim, -0.32, 0, 0.05); box('solid', 0.1, 0.55, 0.1, trim, 0.32, 0, 0.05); pop(); }
    // chaminé
    if (p.chimney ?? R() < 0.6) {
      const cx = (R() < 0.5 ? -1 : 1) * W * 0.28;
      box('solid', 0.75, rise + 0.9, 0.75, pick(['#b5523d', '#9aa0aa', '#c96a4a']), cx, wt + (rise + 0.9) / 2 + 0.2, -D * 0.18);
      box('solid', 0.95, 0.16, 0.95, '#5a5f6a', cx, wt + rise + 1.2, -D * 0.18);
    }
    // frente
    const doorX = p.doorX ?? (W > 7 ? (R() < 0.5 ? -1 : 1) * W * 0.18 : 0);
    const fz = D / 2;
    if (!p.noDoor) {
      push(doorX, y0, fz);
      box('solid', 1.55, 2.55, 0.12, trim, 0, 1.25, 0.05);
      const dc = p.door ?? pick(PALETA.portas);
      box('solid', 1.2, 2.25, 0.1, dc, 0, 1.12, 0.1);
      for (const yy of [0.55, 1.6]) box('solid', 0.85, 0.7, 0.03, new THREE.Color(dc).offsetHSL(0, 0, 0.07).getStyle(), 0, yy, 0.16);
      box('solid', 0.08, 0.08, 0.08, '#f2c43a', 0.42, 1.05, 0.2);
      box('lamp', 0.18, 0.28, 0.18, '#fff', 1.0, 2.0, 0.12);
      pop();
    }
    // varanda / alpendre
    if (!p.noPorch && (p.porch ?? R() < 0.7)) {
      push(doorX, y0, fz);
      box('solid', 2.4, 0.16, 1.4, trim, 0, 2.85, 0.7);
      box('solid', 2.5, 0.08, 1.5, roof, 0, 2.97, 0.72);
      for (const s of [-1, 1]) box('solid', 0.14, 2.8, 0.14, trim, s * 1.08, 1.4, 1.32);
      pop();
    }
    if (!p.noDoor) { box('solid', 2.0, 0.18, 0.9, '#d8d2c8', doorX, 0.09, fz + 0.45); box('solid', 1.7, 0.18, 0.5, '#cfc8bd', doorX, 0.27 - 0.09, fz + 0.25); }
    // janelas
    const lits = [];
    const fazJ = (x, y, w, h, o = {}) => { lits.push(janela(w, h, { persiana: per, floreira: flo && y < 2 ? flo : null, litChance: p.litChance, ...o })); };
    const wins = (count, span, avoid) => { const out = []; for (let i = 0; i < count; i++) { const x = -span / 2 + span * (i + 0.5) / count; if (avoid === undefined || Math.abs(x - avoid) > 1.35) out.push(x); } return out; };
    for (let f = 0; f < floors; f++) {
      const yy = y0 + f * FH + 1.55;
      push(0, 0, fz + 0.005);
      const n = Math.max(2, Math.round(W / 2.6));
      for (const x of (p.frontWins && f === 0 ? p.frontWins : wins(n, W - 1.4, f === 0 && !p.noDoor ? doorX : undefined))) {
        if (typeof x === 'object') { push(x.x, x.y ?? yy, 0); fazJ(0, 0, x.w ?? 1.3, x.h ?? 1.35, x); pop(); continue; }
        push(x, yy, 0); fazJ(0, 0, 1.2, 1.35); pop();
      }
      pop();
      for (const s of [-1, 1]) { // laterais
        push(s * (W / 2 + 0.005), 0, 0, s * Math.PI / 2);
        for (const x of wins(Math.max(1, Math.round(D / 3.2)), D - 1.6)) { push(x, yy, 0); fazJ(0, 0, 1.05, 1.25, { persiana: null }); pop(); }
        pop();
      }
      push(0, 0, -fz - 0.005, Math.PI); // fundos
      for (const x of wins(Math.max(2, Math.round(W / 3)), W - 1.6)) { push(x, yy, 0); fazJ(0, 0, 1.1, 1.25, { persiana: null, floreira: null }); pop(); }
      pop();
    }
    // garagem anexa
    if (p.garage ?? (W >= 7.5 && R() < 0.45)) {
      const gs = p.garageSide ?? (doorX > 0 ? -1 : 1), gw = 3.6, gd = D * 0.85, gx = gs * (W / 2 + gw / 2);
      box('solid', gw, 3.0, gd, wall, gx, 1.5, fz - gd / 2);
      box('solid', gw + 0.3, 0.22, gd + 0.3, trim, gx, 3.1, fz - gd / 2);
      box('solid', 2.8, 2.3, 0.08, '#f4f4f0', gx, 1.15, fz + 0.04);
      for (let i = 1; i < 5; i++) box('solid', 2.8, 0.04, 0.03, '#c9c9c4', gx, i * 0.46, fz + 0.095);
      box('road', 3.2, 0.06, p.setback ?? 4.4, '#8c919a', gx, 0.03, fz + (p.setback ?? 4.4) / 2);
    }
    // quintal da frente
    const sb = p.setback ?? 4.4, lotW = p.lotW ?? W + 2.5;
    if (!p.noPath && !p.noDoor) box('solid', 1.3, 0.06, sb - 0.9, '#d8d2c8', doorX, 0.03, fz + 0.9 + (sb - 0.9) / 2);
    if (p.fence ?? R() < 0.6) {
      const fc = p.fenceColor ?? pick(['#ffffff', '#ffffff', '#f3e9d6', '#8a5a3c']);
      const zf = fz + sb - 0.35;
      for (let x = -lotW / 2; x <= lotW / 2 + 0.01; x += 0.42) {
        if (Math.abs(x - doorX) < 0.95 && !p.noDoor) continue;
        box('solid', 0.1, 0.85, 0.06, fc, x, 0.42, zf);
      }
      for (const yy of [0.3, 0.65]) for (const s of [-1, 1]) {
        const a = s < 0 ? -lotW / 2 : doorX + 0.95, b = s < 0 ? doorX - 0.95 : lotW / 2;
        if (b - a > 0.2) box('solid', b - a, 0.07, 0.04, fc, (a + b) / 2, yy, zf - 0.04);
      }
    } else if (p.hedge ?? R() < 0.7) {
      const zf = fz + sb - 0.5;
      for (const s of [-1, 1]) { const a = s < 0 ? -lotW / 2 : doorX + 1.0, b = s < 0 ? doorX - 1.0 : lotW / 2; if (b - a > 0.4) box('leaves', b - a, 0.75, 0.6, '#3f9a48', (a + b) / 2, 0.375, zf); }
    }
    // piscina no quintal dos fundos
    if (p.pool ?? R() < 0.25) {
      const px = (R() - 0.5) * (W - 4), pz = -D / 2 - 3.4;
      box('solid', 3.6, 0.22, 2.4, '#f2f0ea', px, 0.11, pz);
      box('road', 3.0, 0.05, 1.8, '#3fb7e6', px, 0.21, pz);
      box('road', 1.4, 0.01, 0.06, '#bff0ff', px - 0.4, 0.24, pz - 0.3, 0.3);
    }
    // caixa de correio
    if (!p.noDoor) { box('solid', 0.07, 1.0, 0.07, '#5a5f6a', doorX + 1.05, 0.5, fz + sb - 0.6); box('solid', 0.32, 0.26, 0.44, pick(['#2f68c9', '#c0392b', '#3b3f4a']), doorX + 1.05, 1.08, fz + sb - 0.6); }
    // arbustos na frente da casa
    for (let i = 0; i < 3; i++) { const bx = -W / 2 + 0.6 + R() * (W - 1.2); if (Math.abs(bx - doorX) > 1.2) blob('leaves', 0.45 + R() * 0.2, pick(['#3f9a48', '#4caf50', '#2e8540']), bx, 0.35, fz + 0.55, 0.8); }
    pop();
    return { lits, W, D, floors };
  }

  // ------------------------------------------------------------ árvore
  function tree(x, z, s = 1, kind) {
    const k = kind ?? (R() < 0.7 ? 'redonda' : 'pinheiro');
    const green = pick(['#3f9a48', '#4caf50', '#58b85a', '#2e8540', '#6cc04a']);
    push(x, 0, z, R() * 6);
    cyl('solid', 0.16 * s, 0.24 * s, 2.0 * s, '#7a4f2e', 0, 1.0 * s, 0, 7);
    if (k === 'pinheiro') {
      for (let i = 0; i < 3; i++) { push(0, (2.0 + i * 1.0) * s, 0); put('leaves', new THREE.ConeGeometry((1.5 - i * 0.38) * s, 1.7 * s, 7), green); pop(); }
    } else {
      blob('leaves', 1.35 * s, green, 0, 2.9 * s, 0);
      blob('leaves', 0.95 * s, new THREE.Color(green).offsetHSL(0, 0, 0.05).getStyle(), 0.7 * s, 2.5 * s, 0.4 * s);
      blob('leaves', 0.9 * s, new THREE.Color(green).offsetHSL(0, 0, -0.04).getStyle(), -0.6 * s, 2.6 * s, -0.3 * s);
      blob('leaves', 0.8 * s, green, 0.1 * s, 3.7 * s, -0.1 * s);
    }
    pop();
  }

  // ------------------------------------------------------------ rua (ao longo de x ou de z)
  const lampHeads = [];
  function road(x0, z0, x1, z1, w = 9, o = {}) {
    const alongX = Math.abs(x1 - x0) >= Math.abs(z1 - z0);
    const L = alongX ? Math.abs(x1 - x0) : Math.abs(z1 - z0), cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
    push(cx, 0, cz, alongX ? 0 : Math.PI / 2);
    box('road', L, 0.1, w, '#3d4350', 0, 0.0, 0);
    if (o.dashes !== false) for (let i = -L / 2 + 1.5; i < L / 2 - 1; i += 5) if ((o.gaps || []).every(([g, gw]) => Math.abs(i + 1.1 - (alongX ? g - cx : -(g - cz))) > gw / 2 + 1.2)) box('road', 2.2, 0.02, 0.18, '#f2d64b', i + 1.1, 0.055, 0);
    const sw = o.sidewalk ?? 3.2;
    // vãos (ruas que cruzam), em coordenada do mundo → local
    const gaps = (o.gaps || []).map(([g, gw]) => [alongX ? g - cx : -(g - cz), gw]);
    const livre = (i, m = 0) => !gaps.some(([g, gw]) => Math.abs(i - g) < gw / 2 + m);
    const segs = []; { let a = -L / 2; for (const [g, gw] of [...gaps].sort((p, q) => p[0] - q[0])) { if (g - gw / 2 > a) segs.push([a, g - gw / 2]); a = g + gw / 2; } if (a < L / 2) segs.push([a, L / 2]); }
    for (const s of [-1, 1]) {
      const zc = s * (w / 2 + sw / 2);
      for (const [a, b] of segs) {
        box('solid', b - a, 0.1, sw, '#c3c7ce', (a + b) / 2, 0.05, zc);
        box('solid', b - a, 0.13, 0.22, '#e4e6ea', (a + b) / 2, 0.065, s * (w / 2 + 0.11));
      }
      for (let i = -L / 2 + 2; i < L / 2; i += 2) if (livre(i)) box('solid', 0.05, 0.01, sw, '#a7acb4', i, 0.103, zc);
      if (o.lamps !== false) for (let i = -L / 2 + (o.lampOffset ?? 6) + (s > 0 ? 0 : 7); i < L / 2 - 3; i += 14) {
        if (!livre(i, 1.5)) continue;
        if ((o.lampSkip || []).some(([p0, p1]) => { const wv = alongX ? i + cx : cz - i; return wv > p0 && wv < p1; })) continue;
        const lz = s * (w / 2 + 0.6);
        cyl('solid', 0.07, 0.1, 4.6, '#4a4f5a', i, 2.3, lz, 8);
        box('solid', 0.08, 0.08, 1.1, '#4a4f5a', i, 4.55, lz - s * 0.5);
        box('solid', 0.36, 0.14, 0.5, '#4a4f5a', i, 4.5, lz - s * 1.05);
        box('lamp', 0.3, 0.05, 0.42, '#fff', i, 4.42, lz - s * 1.05);
        push(i, 0, lz - s * 1.05); const wp = new THREE.Vector3().setFromMatrixPosition(top()); pop();
        lampHeads.push(wp);
      }
    }
    pop();
  }
  function crossing(x, z, w = 9, alongX = true) { // faixa de pedestre
    push(x, 0, z, alongX ? 0 : Math.PI / 2);
    for (let i = 0; i < 7; i++) box('road', 0.6, 0.02, 2.8, '#f4f4f4', 0, 0.06, -w / 2 + 0.9 + i * (w - 1.8) / 6, Math.PI / 2);
    pop();
  }
  function plate(x, z, w, d, color, y = 0.02, key = 'road') { box(key, w, 0.04, d, color, x, y, z); }

  // ------------------------------------------------------------ montanhas e prédios ao longe
  function mountain(x, z, r, h, color = '#7fa6c9') { push(x, 0, z, R() * 6); put('solid', new THREE.ConeGeometry(r, h, 7), color); pop(); push(x, h * 0.32, z); put('solid', new THREE.ConeGeometry(r * 0.38, h * 0.36, 7), '#eef4fa'); pop(); }
  function tower(x, z, w, d, h, color) {
    push(x, 0, z);
    box('solid', w, h, d, color, 0, h / 2, 0);
    for (let y = 2; y < h - 1; y += 2.4) for (const [fx, fz, rot, span] of [[0, d / 2 + 0.02, 0, w], [0, -d / 2 - 0.02, Math.PI, w], [w / 2 + 0.02, 0, Math.PI / 2, d], [-w / 2 - 0.02, 0, -Math.PI / 2, d]]) {
      push(fx, y, fz, rot); for (let x = -span / 2 + 1; x < span / 2 - 0.6; x += 1.6) box(R() < 0.35 ? 'lit' : 'glass', 0.9, 1.2, 0.05, '#86b6d6', x, 0, 0); pop();
    }
    box('solid', w + 0.3, 0.4, d + 0.3, '#e6e2da', 0, h + 0.2, 0);
    pop();
  }

  // ------------------------------------------------------------ juntar
  let grupo = null;
  function build() {
    grupo = new THREE.Group();
    for (const [key, list] of buckets) {
      for (let i = 0; i < list.length; i += 4000) {
        const g = mergeGeometries(list.slice(i, i + 4000), false);
        const m = new THREE.Mesh(g, mats[key]); m.castShadow = sombra[key] ?? false; m.receiveShadow = recebe[key] ?? true; m.name = 'cidade_' + key;
        grupo.add(m);
      }
    }
    buckets.clear();
    return grupo;
  }
  function setNight(on, k = 1) {
    mats.lit.emissiveIntensity = on ? 1.25 * k : 0;
    mats.lit.color.setHex(on ? 0xffe6b8 : 0xffffff);
    mats.lamp.emissiveIntensity = on ? 2.2 * k : 0;
  }
  return { house, tree, road, crossing, plate, mountain, tower, box, blob, push, pop, build, setNight, mats, lampHeads, wind, rand: R, pick };
}
