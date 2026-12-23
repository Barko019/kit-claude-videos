/**
 * F1 1988 (fim da era turbo) para o motor Corrida Hybrid — McLaren MP4/4 fiel às fotos (museu Honda / Goodwood).
 *
 * build1988Car({ team: 'mp44' | 'ferrariF187' | objeto, number: 12, helmet: 'senna' | 'prost' | 'berger' | [base, faixa1, faixa2] })
 * Retorna THREE.Group (+Z = frente), mesma interface do f1_1979_cars: userData.spinWheels(dist), setLockSmoke(t,k,side), setSparks(t,k,side,z),
 * userData.wheels [FL, FR, RL, RR], userData.helmet, userData.frontWing, userData.setDamage(0..1) (asa dianteira e suspensão dianteira direita quebradas).
 *
 * Medidas do MP4/4: entre-eixos 2,875 m, comprimento 4,39 m, bitola 1,82/1,67 m. Carro MUITO baixo: o piloto vai quase deitado,
 * só o topo do capacete aparece (~0,86 m do chão). Pintura: branco + vermelho fluorescente em "flecha" (bico e frente dos sidepods),
 * placas da asa traseira vermelhas com o número, aletas pretas sobre os sidepods, rodas escuras. Sem logos reais.
 */
import * as THREE from './vendor/three.module.js';

const TEAMS = {
  mp44: { white: '#f6f6f3', red: '#ff3a1c', dark: '#15171c', rim: 0x2a2c31, numCol: '#ff3a1c', suit: '#f6f6f3', chevron: true },
  ferrariF187: { white: '#d40f17', red: '#d40f17', dark: '#15171c', rim: 0xc9ccd2, numCol: '#ffffff', suit: '#d40f17', chevron: false },
  lotus100T: { white: '#f2d400', red: '#1f57b8', dark: '#15171c', rim: 0xc9a43a, numCol: '#1f57b8', suit: '#f2d400', chevron: false },
  williamsFW12: { white: '#f6f6f3', red: '#1b3f9a', dark: '#15171c', rim: 0xc9ccd2, numCol: '#1b3f9a', suit: '#f6f6f3', chevron: false },
};
const HELMETS = {
  // Senna: amarelo, faixa verde em volta da viseira e faixa azul logo abaixo (vista lateral), topo amarelo
  senna: (x, w, h) => { x.fillStyle = '#ffd200'; x.fillRect(0, 0, w, h); x.fillStyle = '#0f8a3c'; x.fillRect(0, h * 0.40, w, h * 0.09); x.fillStyle = '#1f3fae'; x.fillRect(0, h * 0.49, w, h * 0.08); x.fillStyle = '#ffd200'; x.fillRect(0, h * 0.57, w, h * 0.02); },
  // Prost: branco com faixas azul e vermelha
  prost: (x, w, h) => { x.fillStyle = '#f4f4f2'; x.fillRect(0, 0, w, h); x.fillStyle = '#1b3f9a'; x.fillRect(0, h * 0.36, w, h * 0.12); x.fillStyle = '#d61b1b'; x.fillRect(0, h * 0.48, w, h * 0.05); },
  berger: (x, w, h) => { x.fillStyle = '#d61b1b'; x.fillRect(0, 0, w, h); x.fillStyle = '#f4f4f2'; x.fillRect(0, h * 0.40, w, h * 0.08); },
};
function tex(w, h, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}
// loft de seções superelípticas [z, meia-largura, y-baixo, y-topo, expoente-topo]; uv: u em volta (0 = baixo, 0,25 = direita(+x), 0,5 = topo), v = 1 na frente
function loft(st, M = 36) {
  const zA = st[0][0], zB = st[st.length - 1][0]; const pos = [], uv = [], idx = [];
  st.forEach(([z, hw, yb, yt, nTop = 3.2]) => { const mid = (yb + yt) / 2, hh = (yt - yb) / 2;
    for (let k = 0; k <= M; k++) { const th = -Math.PI / 2 + (2 * Math.PI * k) / M, c = Math.cos(th), s = Math.sin(th); const n = s < 0 ? 6 : nTop;
      pos.push(hw * Math.sign(c) * Math.abs(c) ** (2 / n), mid + hh * Math.sign(s) * Math.abs(s) ** (2 / n), z); uv.push(k / M, (z - zB) / (zA - zB)); } });
  const R = M + 1; for (let i = 0; i < st.length - 1; i++) for (let k = 0; k < M; k++) { const a = i * R + k; idx.push(a, a + R, a + 1, a + 1, a + R, a + R + 1); }
  [0, st.length - 1].forEach((i) => { const [z, , yb, yt] = st[i]; const ci = pos.length / 3; pos.push(0, (yb + yt) / 2, z); uv.push(0.5, (z - zB) / (zA - zB)); for (let k = 0; k < M; k++) idx.push(ci, i * R + k, i * R + k + 1); });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
const rod = (a, b, r, mat) => { const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b); const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, A.distanceTo(B), 6), mat); m.position.copy(A).add(B).multiplyScalar(0.5); m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), B.clone().sub(A).normalize()); return m; };
let SOFT = null;
const softTex = () => tex(128, 128, (x, w) => { const g = x.createRadialGradient(w / 2, w / 2, 2, w / 2, w / 2, w / 2); g.addColorStop(0, 'rgba(255,255,255,0.95)'); g.addColorStop(0.5, 'rgba(235,238,244,0.45)'); g.addColorStop(1, 'rgba(235,238,244,0)'); x.fillStyle = g; x.fillRect(0, 0, w, w); });

export function build1988Car(opts = {}) {
  const T = typeof opts.team === 'object' ? opts.team : (TEAMS[opts.team] || TEAMS.mp44);
  const num = String(opts.number ?? 12);
  const car = new THREE.Group(); const topDecals = [];
  const paint = (map, color = 0xffffff) => new THREE.MeshPhysicalMaterial({ map, color, roughness: 0.22, metalness: 0.05, clearcoat: 1, clearcoatRoughness: 0.08 });
  const solid = (c, r = 0.25, m = 0.05) => new THREE.MeshPhysicalMaterial({ color: c, roughness: r, metalness: m, clearcoat: 0.8, clearcoatRoughness: 0.1 });
  const matWhite = solid(T.white), matRed = solid(T.red), matDark = new THREE.MeshStandardMaterial({ color: T.dark, roughness: 0.55, metalness: 0.2 });
  const matBlack = new THREE.MeshStandardMaterial({ color: 0x07080b, roughness: 0.7 });
  const carbon = new THREE.MeshStandardMaterial({ map: tex(64, 64, (x, w, h) => { for (let i = 0; i < 8; i++) for (let j = 0; j < 8; j++) { x.fillStyle = (i + j) % 2 ? '#1b1d22' : '#2a2d33'; x.fillRect(i * 8, j * 8, 8, 8); } }), roughness: 0.35, metalness: 0.3 });

  // ---------- pintura em "flecha": vermelho no topo, recuando conforme vai para trás (bico) / para a frente (sidepod)
  const chevTex = (fn) => tex(512, 512, (x, w, h) => { const img = x.createImageData(w, h); const W_ = [246, 246, 243], R_ = [255, 58, 28];
    const hex = (c) => [parseInt(c.slice(1, 3), 16), parseInt(c.slice(3, 5), 16), parseInt(c.slice(5, 7), 16)];
    const cw = hex(T.white), cr = hex(T.red);
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const u = i / w, v = 1 - j / h; const red = T.chevron && fn(Math.abs(u - 0.5), v); const c = red ? cr : cw; const p = (j * w + i) * 4; img.data[p] = c[0]; img.data[p + 1] = c[1]; img.data[p + 2] = c[2]; img.data[p + 3] = 255; }
    x.putImageData(img, 0, 0); void W_; void R_; });
  // bico: branco na ponta (número), vermelho começa atrás do número e alarga para os lados até o cockpit
  const noseTex = chevTex((du, v) => v < 0.70 && v > 0.30 && du < 0.06 + (0.70 - v) * 0.55);
  // sidepod: vermelho cobre topo e metade de cima dos lados na frente, recuando para só o topo até o meio
  const podTex = chevTex((du, v) => v > 0.38 && du < 0.08 + (v - 0.38) * 0.42);

  // ---------- monocoque: bico fino e baixo, cockpit longo
  const mono = loft([
    [2.22, 0.045, 0.13, 0.20, 2.2], [2.00, 0.10, 0.11, 0.25], [1.60, 0.17, 0.10, 0.32], [1.20, 0.22, 0.09, 0.38], [0.80, 0.27, 0.08, 0.45],
    [0.40, 0.33, 0.07, 0.50], [0.00, 0.36, 0.07, 0.50], [-0.40, 0.36, 0.07, 0.48], [-0.75, 0.33, 0.08, 0.44],
  ]);
  const body = new THREE.Mesh(mono, paint(noseTex)); car.add(body);
  // abertura do cockpit (preta, longa) e encosto
  const cockpit = new THREE.Mesh(new THREE.CapsuleGeometry(0.17, 0.62, 6, 14), matBlack); cockpit.rotation.x = Math.PI / 2; cockpit.scale.set(1, 1, 0.22); cockpit.position.set(0, 0.49, 0.18); car.add(cockpit);
  // ---------- sidepods longos e baixos com garrafa de coca na traseira
  [1, -1].forEach((sx) => {
    const pod = loft([[0.62, 0.20, 0.07, 0.30, 5], [0.45, 0.27, 0.06, 0.40, 5], [0.0, 0.29, 0.06, 0.42, 5], [-0.55, 0.27, 0.06, 0.40, 5], [-1.05, 0.19, 0.07, 0.33, 5], [-1.45, 0.11, 0.08, 0.27, 5]], 28);
    const p = new THREE.Mesh(pod, paint(podTex)); p.position.x = sx * 0.50; car.add(p);
    const inlet = new THREE.Mesh(new THREE.PlaneGeometry(0.34, 0.20), matBlack); inlet.position.set(sx * 0.50, 0.24, 0.625); car.add(inlet);
    // aletas pretas (saída de ar quente) em duas fileiras no topo do sidepod
    for (let k = 0; k < 9; k++) { const g_ = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.012, 0.035), matBlack); g_.position.set(sx * (0.46 + (k % 2) * 0.0), 0.418 - k * 0.004, -0.30 - k * 0.075); g_.rotation.x = -0.05; car.add(g_); }
    // fundo plano / degrau
    const floor = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.02, 2.6), carbon); floor.position.set(sx * 0.42, 0.05, -0.35); car.add(floor);
    // retrovisor na borda do sidepod
    car.add(rod([sx * 0.33, 0.44, 0.42], [sx * 0.47, 0.50, 0.44], 0.009, matDark));
    const mh = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.065, 0.05), matWhite); mh.position.set(sx * 0.49, 0.505, 0.44); car.add(mh);
    const mg = new THREE.Mesh(new THREE.PlaneGeometry(0.11, 0.05), new THREE.MeshStandardMaterial({ color: 0x9fb6c8, metalness: 0.9, roughness: 0.05 })); mg.position.set(sx * 0.49, 0.505, 0.414); mg.rotation.y = Math.PI; car.add(mg);
  });
  // ---------- tampa do motor baixa, com santo antônio pequeno e tomada atrás da cabeça
  const cover = loft([[-0.12, 0.30, 0.30, 0.60, 2.4], [-0.45, 0.30, 0.28, 0.60], [-0.95, 0.24, 0.26, 0.50], [-1.45, 0.17, 0.22, 0.40], [-1.85, 0.11, 0.20, 0.31]], 28);
  car.add(new THREE.Mesh(cover, matWhite));
  const hoop = new THREE.Mesh(new THREE.TorusGeometry(0.10, 0.025, 8, 16, Math.PI), matWhite); hoop.position.set(0, 0.62, -0.18); car.add(hoop);
  const snork = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.08, 0.22), matWhite); snork.position.set(0, 0.64, -0.32); car.add(snork);
  const snM = new THREE.Mesh(new THREE.PlaneGeometry(0.14, 0.05), matBlack); snM.position.set(0, 0.645, -0.209); car.add(snM);
  [1, -1].forEach((sx) => { for (let k = 0; k < 6; k++) { const g_ = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.11, 0.035), matBlack); g_.position.set(sx * 0.255, 0.44, -0.55 - k * 0.07); car.add(g_); } });
  // câmbio, difusor, escapamento do turbo
  const gb = new THREE.Mesh(new THREE.BoxGeometry(0.30, 0.20, 0.40), carbon); gb.position.set(0, 0.24, -1.95); car.add(gb);
  const dif = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.18, 0.35), carbon); dif.position.set(0, 0.12, -2.05); dif.rotation.x = 0.35; car.add(dif);
  [1, -1].forEach((sx) => { const ex = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.06, 0.22, 12, 1, true), new THREE.MeshStandardMaterial({ color: 0x8a6b4a, metalness: 0.9, roughness: 0.35, side: THREE.DoubleSide })); ex.rotation.x = Math.PI / 2; ex.position.set(sx * 0.18, 0.28, -2.12); car.add(ex); });
  // número no topo do bico (vermelho sobre o branco)
  const numTex = (fg, bg = null, w = 256, h = 160) => tex(w, h, (x) => { x.clearRect(0, 0, w, h); if (bg) { x.fillStyle = bg; x.fillRect(0, 0, w, h); } x.fillStyle = fg; x.font = `italic 900 ${h * 0.9}px "Arial Black", "Segoe UI", Arial`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(num, w / 2, h * 0.55); });
  const nn = new THREE.Mesh(new THREE.PlaneGeometry(0.22, 0.14), new THREE.MeshBasicMaterial({ map: numTex(T.numCol), transparent: true })); nn.position.set(0, 0.3, 1.85); car.add(nn); topDecals.push(nn);
  [1, -1].forEach((sx) => { const sn = new THREE.Mesh(new THREE.PlaneGeometry(0.2, 0.12), new THREE.MeshBasicMaterial({ map: numTex(T.numCol), transparent: true })); sn.position.set(sx * 0.795, 0.27, -0.2); sn.rotation.y = sx * Math.PI / 2; car.add(sn); });

  // ---------- asa dianteira: dois planos de cada lado do bico + placas laterais
  const fw = new THREE.Group(); car.add(fw);
  [1, -1].forEach((sx) => {
    const m1 = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.025, 0.34), matWhite); m1.position.set(sx * 0.47, 0.10, 2.0); m1.rotation.x = -0.06; fw.add(m1);
    const f1 = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.02, 0.16), matWhite); f1.position.set(sx * 0.49, 0.16, 1.80); f1.rotation.x = -0.45; fw.add(f1);
    const band = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.022, 0.03), matRed); band.position.set(sx * 0.49, 0.192, 1.735); band.rotation.x = -0.45; fw.add(band);
    const ep = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.2, 0.46), matWhite); ep.position.set(sx * 0.81, 0.15, 1.95); fw.add(ep);
  });
  car.userData.frontWing = fw;
  // ---------- asa traseira: dois elementos + placas laterais vermelhas com o número; asinha baixa (beam wing)
  const rw = new THREE.Group(); rw.position.set(0, 0, -2.0); car.add(rw);
  const main = new THREE.Mesh(new THREE.BoxGeometry(0.98, 0.03, 0.36), matWhite); main.position.set(0, 0.80, -0.05); main.rotation.x = 0.14; rw.add(main);
  const flap = new THREE.Mesh(new THREE.BoxGeometry(0.98, 0.025, 0.2), matRed); flap.position.set(0, 0.90, -0.27); flap.rotation.x = 0.55; rw.add(flap);
  const beam = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.022, 0.2), carbon); beam.position.set(0, 0.40, -0.1); rw.add(beam);
  const epT = tex(256, 256, (x, w, h) => { x.fillStyle = T.red; x.fillRect(0, 0, w, h); x.fillStyle = T.chevron ? '#ffffff' : T.white; x.font = `italic 900 ${h * 0.42}px "Arial Black", Arial`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(num, w * 0.5, h * 0.38); });
  [1, -1].forEach((sx) => { const ep = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.74, 0.62), [matRed, matRed, matRed, matRed, new THREE.MeshPhysicalMaterial({ map: epT, roughness: 0.25, clearcoat: 1 }), matRed]);
    ep.position.set(sx * 0.5, 0.70, -0.12); rw.add(ep); const epS = new THREE.Mesh(new THREE.PlaneGeometry(0.6, 0.72), new THREE.MeshPhysicalMaterial({ map: epT, roughness: 0.25, clearcoat: 1 })); epS.position.set(sx * 0.512, 0.70, -0.12); epS.rotation.y = sx * Math.PI / 2; rw.add(epS); });
  rw.add(rod([0, 0.30, 0.15], [0, 0.78, -0.02], 0.025, carbon));

  // ---------- piloto quase deitado: só o capacete e os ombros aparecem; para-brisa pequeno fumê
  const shoulders = new THREE.Mesh(new THREE.CapsuleGeometry(0.1, 0.22, 4, 10), new THREE.MeshStandardMaterial({ color: opts.suit || T.suit, roughness: 0.7 })); shoulders.rotation.z = Math.PI / 2; shoulders.position.set(0, 0.52, -0.02); car.add(shoulders);
  const hDraw = Array.isArray(opts.helmet) ? (x, w, h) => { const [b, a1, a2] = opts.helmet; x.fillStyle = b; x.fillRect(0, 0, w, h); x.fillStyle = a1; x.fillRect(0, h * 0.38, w, h * 0.1); x.fillStyle = a2 || a1; x.fillRect(0, h * 0.48, w, h * 0.06); } : (HELMETS[opts.helmet] || HELMETS.senna);
  const helmet = new THREE.Mesh(new THREE.SphereGeometry(0.15, 28, 20), new THREE.MeshPhysicalMaterial({ map: tex(256, 128, hDraw), roughness: 0.12, clearcoat: 1, clearcoatRoughness: 0.05 }));
  helmet.rotation.y = -Math.PI / 2; helmet.position.set(0, 0.70, 0.02); car.add(helmet);
  const visor = new THREE.Mesh(new THREE.SphereGeometry(0.155, 22, 8, Math.PI / 2 - 0.75, 1.5, 1.25, 0.34), new THREE.MeshStandardMaterial({ color: 0x141a24, roughness: 0.06, metalness: 0.85, side: THREE.DoubleSide }));
  visor.position.copy(helmet.position); car.add(visor);
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(0.40, 0.12), new THREE.MeshStandardMaterial({ color: 0x3a4a5a, transparent: true, opacity: 0.55, roughness: 0.05, metalness: 0.3, side: THREE.DoubleSide })); screen.position.set(0, 0.55, 0.46); screen.rotation.x = -0.75; car.add(screen);
  car.userData.helmet = helmet; car.userData.driver = [helmet, visor, shoulders];

  // ---------- rodas 13" escuras, pneus slick largos com aro aparente
  const wheels = [], spokesAll = [], blurs = [];
  const matRubber = new THREE.MeshStandardMaterial({ color: 0x131417, roughness: 0.85 }), matSide = new THREE.MeshStandardMaterial({ color: 0x1a1b1f, roughness: 0.9, side: THREE.DoubleSide });
  const matRim = new THREE.MeshStandardMaterial({ color: T.rim, metalness: 0.8, roughness: 0.3 }), matRimIn = new THREE.MeshStandardMaterial({ color: T.rim, metalness: 0.7, roughness: 0.4, side: THREE.DoubleSide });
  const matHub = new THREE.MeshStandardMaterial({ color: 0xc8a64a, metalness: 0.9, roughness: 0.25 });
  const letterT = tex(1024, 64, (x, w, h) => { x.clearRect(0, 0, w, h); x.fillStyle = 'rgba(235,235,235,0.95)'; x.font = '900 40px Arial'; x.textBaseline = 'middle'; for (let k = 0; k < 2; k++) x.fillText('E A G L E', k * w / 2 + 120, h / 2); });
  const WC = [[0.905, 0.30, 1.44, 0.30, 0.30], [-0.905, 0.30, 1.44, 0.30, 0.30], [0.84, 0.33, -1.435, 0.33, 0.45], [-0.84, 0.33, -1.435, 0.33, 0.45]];
  WC.forEach(([wx, wy, wz, rad, wid]) => {
    const wg = new THREE.Group(); const tire = new THREE.Mesh(new THREE.CylinderGeometry(rad, rad, wid, 40, 1, true), matRubber); tire.rotation.z = Math.PI / 2; wg.add(tire);
    const R = rad * 0.62;
    [-1, 1].forEach((s) => { const face = s * Math.PI / 2, edge = s * wid / 2;
      const side = new THREE.Mesh(new THREE.RingGeometry(R, rad, 44), matSide); side.rotation.y = face; side.position.x = edge; wg.add(side);
      if (s === Math.sign(wx)) { const lt = new THREE.Mesh(new THREE.RingGeometry(R + 0.04, rad - 0.03, 44, 1), new THREE.MeshBasicMaterial({ map: letterT, transparent: true, side: THREE.DoubleSide })); lt.rotation.y = face; lt.position.x = edge + s * 0.002; const uv = lt.geometry.attributes.uv, pp = lt.geometry.attributes.position; for (let i = 0; i < uv.count; i++) { const a = Math.atan2(pp.getY(i), pp.getX(i)); const r = Math.hypot(pp.getX(i), pp.getY(i)); uv.setXY(i, (a / (2 * Math.PI) + 1) % 1, (r - R - 0.04) / (rad - 0.07 - R)); } wg.add(lt); }
      const sh = new THREE.Mesh(new THREE.TorusGeometry(rad - 0.03, 0.03, 8, 40), matRubber); sh.rotation.y = Math.PI / 2; sh.position.x = edge - s * 0.02; wg.add(sh);
      const lip = new THREE.Mesh(new THREE.TorusGeometry(R, 0.014, 8, 40), new THREE.MeshStandardMaterial({ color: 0x9aa0a8, metalness: 0.9, roughness: 0.2 })); lip.rotation.y = Math.PI / 2; lip.position.x = edge; wg.add(lip);
      const barrel = new THREE.Mesh(new THREE.CylinderGeometry(R, R, 0.08, 36, 1, true), matRimIn); barrel.rotation.z = Math.PI / 2; barrel.position.x = edge - s * 0.04; wg.add(barrel);
      const rimFace = new THREE.Mesh(new THREE.CircleGeometry(R, 36), matRim); rimFace.rotation.y = face; rimFace.position.x = edge - s * 0.08; wg.add(rimFace);
      const spokes = new THREE.Group();
      for (let k = 0; k < 6; k++) { const sp = new THREE.Mesh(new THREE.BoxGeometry(0.03, R * 0.8, 0.06), matRim); sp.position.y = R * 0.45; const piv = new THREE.Group(); piv.rotation.x = (k * 2 * Math.PI) / 6; piv.add(sp); spokes.add(piv);
        const hole = new THREE.Mesh(new THREE.CircleGeometry(R * 0.15, 14), matBlack); hole.rotation.y = face; hole.position.set(s * 0.001, Math.cos((k + 0.5) * Math.PI / 3) * R * 0.56, Math.sin((k + 0.5) * Math.PI / 3) * R * 0.56); spokes.add(hole); }
      const hub = new THREE.Mesh(new THREE.CylinderGeometry(R * 0.22, R * 0.26, 0.05, 6), matHub); hub.rotation.z = Math.PI / 2; hub.position.x = s * 0.02; spokes.add(hub);
      spokes.position.x = edge - s * 0.075; wg.add(spokes); spokesAll.push(spokes);
      const blur = new THREE.Mesh(new THREE.RingGeometry(R * 0.2, R * 0.96, 32), new THREE.MeshBasicMaterial({ color: 0x3a3c42, transparent: true, opacity: 0.7, side: THREE.DoubleSide })); blur.rotation.y = face; blur.position.x = edge - s * 0.06; blur.visible = false; wg.add(blur); blurs.push(blur); });
    wg.position.set(wx, wy, wz); car.add(wg); wheels.push(wg);
    const sx = Math.sign(wx), ix = wx - sx * (wid / 2 + 0.03);
    const arms = [rod([sx * 0.2, 0.30, wz + 0.14], [ix, wy + 0.08, wz], 0.012, matDark), rod([sx * 0.2, 0.30, wz - 0.16], [ix, wy + 0.08, wz], 0.012, matDark), rod([sx * 0.2, 0.12, wz + 0.16], [ix, wy - 0.09, wz], 0.012, matDark), rod([sx * 0.2, 0.12, wz - 0.18], [ix, wy - 0.09, wz], 0.012, matDark), rod([sx * 0.22, 0.40, wz - 0.05], [ix, wy - 0.06, wz], 0.014, matDark)];
    arms.forEach((a) => car.add(a)); wg.userData.arms = arms;
  });
  let lastDist = null;
  car.userData.spinWheels = (dist) => { const fast = lastDist !== null && Math.abs(dist - lastDist) > 0.35; lastDist = dist; wheels.forEach((w) => { w.rotation.x = dist / 0.31; }); spokesAll.forEach((s) => { s.visible = !fast; }); blurs.forEach((b) => { b.visible = fast; }); };
  car.userData.wheels = wheels;
  // dano da batida na Portier: asa dianteira solta, roda dianteira direita torta (suspensão quebrada)
  const FR = wheels[1], FR0 = FR.position.clone(), fw0 = fw.position.clone();
  car.userData.setDamage = (k) => { k = Math.max(0, Math.min(1, k)); FR.position.set(FR0.x - 0.12 * k, FR0.y - 0.06 * k, FR0.z - 0.18 * k); FR.rotation.y = -0.55 * k; FR.rotation.z = 0.35 * k;
    fw.position.set(fw0.x - 0.05 * k, fw0.y - 0.06 * k, fw0.z + 0.0); fw.rotation.set(-0.12 * k, 0.18 * k, -0.12 * k); FR.userData.arms.forEach((a) => { a.visible = k < 0.5; }); };

  // ---------- fumaça de pneu travado e faíscas
  SOFT = SOFT || softTex();
  const smoke = new THREE.Group(); for (let i = 0; i < 18; i++) { const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: SOFT, transparent: true, depthWrite: false, opacity: 0 })); sp.userData.k = i; smoke.add(sp); }
  smoke.visible = false; car.add(smoke); car.userData.smoke = smoke;
  car.userData.setLockSmoke = (t, k = 1, side = 1) => { smoke.visible = k > 0.01; smoke.children.forEach((sp) => { const i = sp.userData.k, ph = ((t * 1.6 + i * 0.0557) % 1); sp.position.set(side * (0.85 + ph * 0.5) + Math.sin(i * 7.1) * 0.15, 0.2 + ph * 1.0, 1.44 - ph * 4.2); const s = 0.4 + ph * 2.0; sp.scale.set(s, s * 0.8, 1); sp.material.opacity = 0.65 * (1 - ph) * k; }); };
  const sparkGeo = new THREE.BufferGeometry(); const sparkPos = new Float32Array(40 * 6); sparkGeo.setAttribute('position', new THREE.BufferAttribute(sparkPos, 3));
  const sparks = new THREE.LineSegments(sparkGeo, new THREE.LineBasicMaterial({ color: 0xffd36a, transparent: true, opacity: 0.95 })); sparks.visible = false; car.add(sparks); car.userData.sparks = sparks;
  car.userData.setSparks = (t, k = 1, side = 1, z = 1.44) => { sparks.visible = k > 0.01; sparks.material.opacity = 0.95 * k; for (let i = 0; i < 40; i++) { const ph = ((t * 3.1 + i * 0.173) % 1), a = i * 2.39; const x0 = side * 0.95, y0 = 0.25, z0 = z; const vx = side * (0.4 + (i % 5) * 0.12), vy = 0.6 + (i % 7) * 0.15, vz = -1.6 - (i % 3) * 0.6; const x = x0 + vx * ph + Math.sin(a) * 0.05, y = y0 + vy * ph - 1.5 * ph * ph, zz = z0 + vz * ph; sparkPos.set([x, Math.max(0.02, y), zz, x - vx * 0.05, Math.max(0.02, y - vy * 0.05), zz - vz * 0.05], i * 6); } sparkGeo.attributes.position.needsUpdate = true; };
  car.traverse((m) => { if (m.isMesh) m.castShadow = true; });
  // número do bico colado na carenagem (raio de cima para baixo)
  car.updateMatrixWorld(true);
  const solids = []; car.traverse((o) => { if (o.isMesh && !topDecals.includes(o) && !(o.material && o.material.transparent)) solids.push(o); });
  const ray = new THREE.Raycaster(), down = new THREE.Vector3(0, -1, 0);
  topDecals.forEach((d) => { const hit = (dz) => { ray.set(new THREE.Vector3(d.position.x, 3, d.position.z + dz), down); return ray.intersectObjects(solids, false)[0]; };
    const h0 = hit(0), hf = hit(0.06), hb = hit(-0.06); if (!h0) return; const slope = hf && hb ? Math.atan2(hf.point.y - hb.point.y, 0.12) : 0;
    d.position.y = h0.point.y + 0.006; d.rotation.set(-Math.PI / 2 - slope, 0, 0); d.material.polygonOffset = true; d.material.polygonOffsetFactor = -4; d.material.depthWrite = false; });
  car.rotation.order = 'YXZ';
  return car;
}
