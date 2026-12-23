/**
 * Carros de F1 do fim dos anos 70 ("carro-asa", efeito solo) para o motor Corrida Hybrid.
 *
 * build1979Car({ team, number, helmet })
 *   team: 'ferrari312t4' | 'renaultRS10' | 1976: 'ferrari312t2' | 'mclarenM23' | 'surteesTS19' | 'hesketh308' | objeto { body, accent, dark, wing, nose:'shovel'|'narrow', airbox:true|false, turbo:true|false }
 *   helmet: 'gil' (Villeneuve: azul-marinho com V laranja-vermelho) | 'arn' | ['#base', '#faixa1', '#faixa2']
 * Retorna THREE.Group (+Z = frente) com userData.spinWheels(dist), userData.smoke (fumaça de pneu travado; ligar com
 * userData.setLockSmoke(t, força 0..1)), userData.sparks (faísca de toque de roda: userData.setSparks(t, força)).
 *
 * Silhueta de 1979: monocoque estreito e baixo, bico em ponta, sidepods longos e chatos até a roda traseira com saias
 * laterais, pneus slick traseiros MUITO largos, piloto sentado alto com o capacete e os ombros para fora, para-brisa
 * pequeno, asa traseira larga e baixa. Ferrari 312T4: bico "pá" (asa dianteira inteira, larga e chata).
 * Renault RS10: bico estreito com aletas, tubulação do turbo atrás. Sem logos reais: só blocos de cor + números.
 */
import * as THREE from './vendor/three.module.js';

const TEAMS = {
  ferrari312t4: { body: '#d10f14', pod: '#d10f14', accent: '#f4f4f2', dark: '#16181d', wing: '#d10f14', wingBand: '#f4f4f2', hoop: '#d10f14', nose: 'shovel', airbox: false, turbo: false, rim: 0xc9ccd2 },
  // 1976 (era: 1976): laterais curtas sem saia, santo antônio simples, bico estreito com asa dianteira inteira
  ferrari312t2: { era: 1976, body: '#d10f14', pod: '#d10f14', accent: '#f4f4f2', dark: '#16181d', wing: '#d10f14', wingBand: '#f4f4f2', hoop: '#d10f14', nose: 'wide', noseBody: true, airbox: false, turbo: false, rim: 0xc9ccd2 },
  mclarenM23: { era: 1976, body: '#f4f4f2', pod: '#e8261e', accent: '#e8261e', dark: '#16181d', wing: '#f4f4f2', wingBand: '#e8261e', hoop: '#f4f4f2', nose: 'wide', noseBody: true, airbox: true, turbo: false, rim: 0xc9ccd2 },
  surteesTS19: { era: 1976, body: '#f4f4f2', pod: '#f4f4f2', accent: '#1b3f9a', dark: '#16181d', wing: '#1b3f9a', wingBand: '#f4f4f2', hoop: '#1b3f9a', nose: 'wide', noseBody: true, airbox: true, turbo: false, rim: 0xc9ccd2 },
  hesketh308: { era: 1976, body: '#16181d', pod: '#f4f4f2', accent: '#d61b1b', dark: '#0c0d10', wing: '#16181d', wingBand: '#d61b1b', hoop: '#16181d', nose: 'wide', noseBody: true, airbox: true, turbo: false, rim: 0xc9ccd2 },
  // 1978 (Anderstorp): só blocos de cor da época, sem marcas
  brabhamBT46B: { body: '#c8102e', pod: '#c8102e', accent: '#56a8dc', dark: '#16181d', wing: '#1a2033', wingBand: '#c8102e', hoop: '#c8102e', nose: 'wide', noseBody: true, airbox: false, turbo: false, fan: true, suit: 0xf2f3f5, rim: 0xc9ccd2 },
  brabhamBT46: { body: '#c8102e', pod: '#c8102e', accent: '#56a8dc', dark: '#16181d', wing: '#1a2033', wingBand: '#c8102e', hoop: '#c8102e', nose: 'wide', noseBody: true, airbox: false, turbo: false, suit: 0xf2f3f5, rim: 0xc9ccd2 },
  lotus79: { body: '#0e0e10', pod: '#0e0e10', accent: '#c9a43a', dark: '#08080a', wing: '#0e0e10', wingBand: '#c9a43a', hoop: '#0e0e10', nose: 'narrow', airbox: false, turbo: false, suit: 0x111114, rim: 0xc9a43a },
  arrowsFA1: { body: '#c79a2a', pod: '#c79a2a', accent: '#16181d', dark: '#16181d', wing: '#16181d', wingBand: '#c79a2a', hoop: '#c79a2a', nose: 'wide', airbox: false, turbo: false, suit: 0xc79a2a, rim: 0xc9ccd2 },
  ferrari312t3: { body: '#d10f14', pod: '#d10f14', accent: '#f4f4f2', dark: '#16181d', wing: '#d10f14', wingBand: '#f4f4f2', hoop: '#d10f14', nose: 'wide', noseBody: true, airbox: false, turbo: false, rim: 0xc9ccd2 },
  tyrrell008: { body: '#1b4fa0', pod: '#1b4fa0', accent: '#f4f4f2', dark: '#16181d', wing: '#1b4fa0', wingBand: '#f4f4f2', hoop: '#1b4fa0', nose: 'wide', noseBody: true, airbox: true, turbo: false, suit: 0x1b4fa0, rim: 0xc9ccd2 },
  williamsFW06: { body: '#f4f4f2', pod: '#0f6b3a', accent: '#0f6b3a', dark: '#16181d', wing: '#f4f4f2', wingBand: '#0f6b3a', hoop: '#f4f4f2', nose: 'wide', noseBody: true, airbox: true, turbo: false, suit: 0xf2f3f5, rim: 0xc9ccd2 },
  mclarenM26: { body: '#f4f4f2', pod: '#e8261e', accent: '#e8261e', dark: '#16181d', wing: '#f4f4f2', wingBand: '#e8261e', hoop: '#f4f4f2', nose: 'wide', noseBody: true, airbox: true, turbo: false, suit: 0xf2f3f5, rim: 0xc9ccd2 },
  renaultRS10: { body: '#ffcf0a', pod: '#f4f4f2', accent: '#f4f4f2', dark: '#16181d', wing: '#f4f4f2', wingBand: '#ffcf0a', hoop: '#f4f4f2', nose: 'wide', airbox: false, turbo: true, rim: 0xc9ccd2 },
};
const HELMETS = {
  // Gilles Villeneuve: azul-marinho escuro com um "V" estilizado laranja-avermelhado contornado de branco
  gil: (x, w, h) => {
    x.fillStyle = '#152043'; x.fillRect(0, 0, w, h);
    const v = (col, lw) => { x.strokeStyle = col; x.lineWidth = lw; x.lineJoin = 'miter'; x.beginPath(); x.moveTo(w * 0.05, h * 0.22); x.lineTo(w * 0.25, h * 0.55); x.lineTo(w * 0.45, h * 0.22); x.stroke(); x.beginPath(); x.moveTo(w * 0.55, h * 0.22); x.lineTo(w * 0.75, h * 0.55); x.lineTo(w * 0.95, h * 0.22); x.stroke(); };
    v('#ffffff', 22); v('#ff4a12', 13);
    x.fillStyle = '#ff4a12'; x.fillRect(0, h * 0.06, w, h * 0.05);
  },
  // Arnoux: branco com faixas amarela e preta (estilizado)
  // Niki Lauda 1978: vermelho com faixa branca fina (estilizado)
  lau: (x, w, h) => { x.fillStyle = '#c8102e'; x.fillRect(0, 0, w, h); x.fillStyle = '#f2f3f5'; x.fillRect(0, h * 0.40, w, h * 0.06); },
  // Mario Andretti: branco com faixas azul e vermelha (estilizado)
  and: (x, w, h) => { x.fillStyle = '#f2f3f5'; x.fillRect(0, 0, w, h); x.fillStyle = '#1b3f9a'; x.fillRect(0, h * 0.30, w, h * 0.10); x.fillStyle = '#c8102e'; x.fillRect(0, h * 0.42, w, h * 0.06); },
  // John Watson: laranja com faixa preta (estilizado)
  wat: (x, w, h) => { x.fillStyle = '#e8701e'; x.fillRect(0, 0, w, h); x.fillStyle = '#16181d'; x.fillRect(0, h * 0.36, w, h * 0.08); },
  arn: (x, w, h) => {
    x.fillStyle = '#f2f3f5'; x.fillRect(0, 0, w, h);
    x.fillStyle = '#ffcf0a'; x.fillRect(0, h * 0.30, w, h * 0.12);
    x.fillStyle = '#16181d'; x.fillRect(0, h * 0.42, w, h * 0.05);
  },
};

function tex(w, h, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
// loft de seções superelípticas [z, meia-largura, y-baixo, y-topo, expoente-topo]
function loft(st, M = 28) {
  const zA = st[0][0], zB = st[st.length - 1][0];
  const pos = [], uv = [], idx = [];
  st.forEach(([z, hw, yb, yt, nTop = 3.2]) => {
    const mid = (yb + yt) / 2, hh = (yt - yb) / 2;
    for (let k = 0; k <= M; k++) {
      const th = -Math.PI / 2 + (2 * Math.PI * k) / M, c = Math.cos(th), s = Math.sin(th);
      const n = s < 0 ? 6 : nTop;
      pos.push(hw * Math.sign(c) * Math.abs(c) ** (2 / n), mid + hh * Math.sign(s) * Math.abs(s) ** (2 / n), z);
      uv.push(k / M, (z - zB) / (zA - zB));
    }
  });
  const R = M + 1;
  for (let i = 0; i < st.length - 1; i++) for (let k = 0; k < M; k++) { const a = i * R + k; idx.push(a, a + R, a + 1, a + 1, a + R, a + R + 1); }
  [0, st.length - 1].forEach((i) => {
    const [z, , yb, yt] = st[i]; const ci = pos.length / 3; pos.push(0, (yb + yt) / 2, z); uv.push(0.5, (z - zB) / (zA - zB));
    for (let k = 0; k < M; k++) idx.push(ci, i * R + k, i * R + k + 1);
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx); g.computeVertexNormals(); return g;
}
const roundel = (n, ring = '#16181d') => tex(256, 256, (x, w, h) => {
  x.clearRect(0, 0, w, h);
  x.fillStyle = '#ffffff'; x.beginPath(); x.arc(w / 2, h / 2, w * 0.47, 0, 7); x.fill();
  x.strokeStyle = ring; x.lineWidth = 8; x.stroke();
  x.fillStyle = '#111111'; x.font = '900 150px "Segoe UI", Arial'; x.textAlign = 'center'; x.textBaseline = 'middle';
  x.fillText(String(n), w / 2, h / 2 + 8);
});
function softTex() {
  return tex(128, 128, (x, w) => {
    const g = x.createRadialGradient(w / 2, w / 2, 2, w / 2, w / 2, w / 2);
    g.addColorStop(0, 'rgba(255,255,255,0.95)'); g.addColorStop(0.5, 'rgba(235,238,244,0.45)'); g.addColorStop(1, 'rgba(235,238,244,0)');
    x.fillStyle = g; x.fillRect(0, 0, w, w);
  });
}
let SOFT = null;
const rod = (a, b, r, mat) => {
  const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b);
  const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, A.distanceTo(B), 6), mat);
  m.position.copy(A).add(B).multiplyScalar(0.5);
  m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), B.clone().sub(A).normalize()); return m;
};

export function build1979Car(opts = {}) {
  const topDecals = [];
  const T = typeof opts.team === 'object' ? opts.team : (TEAMS[opts.team] || TEAMS.ferrari312t4);
  const car = new THREE.Group();
  const paint = (c, r = 0.24, m = 0.25) => new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: m });
  const matBody = paint(T.body), matPod = paint(T.pod || T.body), matHoop = paint(T.hoop || T.body), matAcc = paint(T.accent), matDark = paint(T.dark, 0.6, 0.2), matWing = paint(T.wing, 0.3);
  const matBlack = new THREE.MeshStandardMaterial({ color: 0x07080b, roughness: 0.75 });
  const E76 = T.era === 1976;
  const matMetal = new THREE.MeshStandardMaterial({ color: 0x9aa0aa, roughness: 0.3, metalness: 0.9 });

  // ---------- monocoque estreito, bico em ponta baixo
  const mono = loft([
    [2.30, 0.07, 0.10, 0.17, 2.4], [2.00, 0.16, 0.09, 0.26], [1.40, 0.22, 0.09, 0.36], [0.80, 0.26, 0.09, 0.46],
    [0.35, 0.29, 0.09, 0.52], [-0.05, 0.30, 0.09, 0.50], [-0.60, 0.29, 0.09, 0.47], [-1.20, 0.26, 0.10, 0.42], [-1.75, 0.20, 0.12, 0.34], [-2.05, 0.12, 0.14, 0.26],
  ]);
  const body = new THREE.Mesh(mono, matBody); body.castShadow = true; car.add(body);
  // faixa de cor de destaque no topo do bico (Renault: preta; Ferrari: sem)
  if (T.turbo) {
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.10, 0.012, 1.4), matDark); stripe.position.set(0, 0.425, 1.15); stripe.rotation.x = 0.09; car.add(stripe);
  }

  // ---------- sidepods de carro-asa: longos, chatos, com saias até o chão
  [1, -1].forEach((sx) => {
    const pod = E76 // 1976: radiador lateral curto em cunha, alto atrás
      ? loft([[0.45, 0.20, 0.13, 0.26, 4], [0.15, 0.24, 0.12, 0.40, 4], [-0.55, 0.24, 0.12, 0.44, 4], [-0.95, 0.18, 0.14, 0.34, 4]], 20)
      : loft([[0.95, 0.27, 0.07, 0.30, 6], [0.65, 0.30, 0.07, 0.40, 6], [-0.40, 0.30, 0.07, 0.40, 6], [-0.95, 0.27, 0.07, 0.34, 6], [-1.15, 0.22, 0.07, 0.26, 6]], 20);
    const p = new THREE.Mesh(pod, matPod); p.position.x = sx * (E76 ? 0.50 : 0.55); p.castShadow = true; car.add(p);
    const inlet = new THREE.Mesh(new THREE.PlaneGeometry(E76 ? 0.30 : 0.42, E76 ? 0.12 : 0.20), matBlack); inlet.position.set(sx * (E76 ? 0.50 : 0.55), E76 ? 0.20 : 0.25, E76 ? 0.455 : 0.955); car.add(inlet);
    if (!E76) { const skirt = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.10, 2.05), matDark); skirt.position.set(sx * 0.845, 0.06, -0.1); car.add(skirt); }
    // faixa clara baixa nas laterais (Ferrari: branca fina; Renault: preta)
    const band = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.06, E76 ? 1.3 : 2.0), T.turbo ? matDark : matAcc); band.position.set(sx * (E76 ? 0.745 : 0.855), E76 ? 0.30 : 0.16, E76 ? -0.25 : -0.1); car.add(band);
    // número na lateral do sidepod
    const np = new THREE.Mesh(new THREE.PlaneGeometry(0.30, 0.30), new THREE.MeshBasicMaterial({ map: roundel(opts.number ?? 12), transparent: true }));
    np.position.set(sx * (E76 ? 0.752 : 0.862), 0.27, E76 ? -0.25 : 0.25); np.rotation.y = sx * Math.PI / 2; car.add(np);
  });

  // ---------- deck: carroceria chata e larga ligando cockpit, sidepods e traseira (sem vão até a asa)
  if (!E76) {
  const deck = new THREE.Mesh(new THREE.BoxGeometry(1.62, 0.05, 1.75), matPod); deck.position.set(0, 0.395, -0.35); car.add(deck);
  const deckRear = new THREE.Mesh(new THREE.BoxGeometry(1.30, 0.05, 0.55), matPod); deckRear.position.set(0, 0.36, -1.45); deckRear.rotation.x = -0.12; car.add(deckRear);
  }
  // santo antônio alto e triangular atrás do capacete (a "barbatana" dos carros de 1978-80)
  const finShape = new THREE.Shape();
  finShape.moveTo(0.05, 0.50); finShape.lineTo(-0.75, 0.50); finShape.lineTo(-0.30, 0.70); finShape.lineTo(-0.14, 1.10); finShape.lineTo(0.0, 1.10); finShape.lineTo(0.05, 0.50);
  const fin = new THREE.Mesh(new THREE.ExtrudeGeometry(finShape, { depth: 0.07, bevelEnabled: true, bevelThickness: 0.015, bevelSize: 0.015, bevelSegments: 2 }), matHoop);
  fin.rotation.y = -Math.PI / 2; fin.position.set(0.035, 0, -0.17); car.add(fin); fin.visible = !E76;
  const hoopTop = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.022, 8, 18, Math.PI), matDark); hoopTop.position.set(0, 1.0, -0.22); car.add(hoopTop);
  [1, -1].forEach((sx) => car.add(rod([sx * 0.11, 1.0, -0.22], [sx * 0.24, 0.52, -0.30], 0.02, matDark)));
  const intake = new THREE.Mesh(new THREE.CircleGeometry(0.06, 14), matBlack); intake.position.set(0, 0.86, -0.16); car.add(intake);
  // ---------- tampa do motor baixa (sem airbox alto) + motor/escape expostos atrás
  const cover = loft([[-0.25, 0.22, 0.30, 0.62, 2.2], [-0.70, 0.24, 0.28, 0.56], [-1.30, 0.22, 0.24, 0.46], [-1.75, 0.17, 0.20, 0.36], [-1.95, 0.10, 0.20, 0.30]], 22);
  const cv = new THREE.Mesh(cover, T.turbo ? matAcc : matBody); car.add(cv);
  if (T.airbox) { const ab = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.20, 0.5), matBody); ab.position.set(0, 0.72, -0.55); car.add(ab); }
  if (E76) { // tomadas de ar baixas dos dois lados do cockpit (1976, depois da proibição do airbox alto)
    [1, -1].forEach((sx) => { const sn = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.14, 0.40), matAcc); sn.position.set(sx * 0.24, 0.60, -0.45); car.add(sn);
      const mo = new THREE.Mesh(new THREE.PlaneGeometry(0.10, 0.10), matBlack); mo.position.set(sx * 0.24, 0.60, -0.249); car.add(mo); });
  }
  const gearbox = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.22, 0.45), matDark); gearbox.position.set(0, 0.26, -2.15); car.add(gearbox);
  [1, -1].forEach((sx) => {
    const ex = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.055, 0.42, 10), matMetal); ex.rotation.x = Math.PI / 2 - 0.15; ex.position.set(sx * 0.16, 0.30, -2.30); car.add(ex);
  });
  if (T.turbo) { // tubulação e intercooler do turbo
    const tb = new THREE.Mesh(new THREE.TorusGeometry(0.10, 0.03, 8, 18, Math.PI * 1.3), matMetal); tb.position.set(0.18, 0.40, -1.75); tb.rotation.y = Math.PI / 2; car.add(tb);
    car.add(rod([-0.15, 0.36, -1.5], [-0.22, 0.44, -1.95], 0.035, matMetal));
  }
  if (T.fan) { // BT46B: radiador deitado sobre o motor + ventilador grande de 7 pás na traseira (gira com o motor)
    const rad = new THREE.Mesh(new THREE.BoxGeometry(0.70, 0.04, 0.62), new THREE.MeshStandardMaterial({ color: 0x2b2e33, roughness: 0.55, metalness: 0.6 }));
    rad.position.set(0, 0.47, -1.20); rad.rotation.x = -0.06; car.add(rad);
    const fins = new THREE.Mesh(new THREE.PlaneGeometry(0.66, 0.58), new THREE.MeshStandardMaterial({ map: tex(128, 128, (x, w, h) => { x.fillStyle = '#3a3e44'; x.fillRect(0, 0, w, h); x.fillStyle = '#16181d'; for (let i = 0; i < w; i += 6) x.fillRect(i, 0, 2, h); }), roughness: 0.6, metalness: 0.5 }));
    fins.rotation.x = -Math.PI / 2 - 0.06; fins.position.set(0, 0.492, -1.20); car.add(fins);
    const fan = new THREE.Group(); fan.position.set(0, 0.42, -2.44);
    const shroud = new THREE.Mesh(new THREE.TorusGeometry(0.33, 0.035, 10, 40), matBody); fan.add(shroud);
    const ring = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.35, 0.16, 40, 1, true), new THREE.MeshStandardMaterial({ color: T.body, roughness: 0.3, metalness: 0.25, side: THREE.DoubleSide }));
    ring.rotation.x = Math.PI / 2; fan.add(ring);
    const rotor = new THREE.Group();
    const matBlade = new THREE.MeshStandardMaterial({ color: 0xb4bac4, roughness: 0.3, metalness: 0.7, side: THREE.DoubleSide });
    for (let k = 0; k < 7; k++) { const piv = new THREE.Group(); piv.rotation.z = k * 2 * Math.PI / 7; const b = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.27, 0.012), matBlade); b.position.y = 0.17; b.rotation.y = 0.5; piv.add(b); rotor.add(piv); }
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.08, 20), matMetal); hub.rotation.x = Math.PI / 2; rotor.add(hub);
    const fanBlur = new THREE.Mesh(new THREE.CircleGeometry(0.31, 40), new THREE.MeshBasicMaterial({ map: tex(128, 128, (x, w, h) => { const g = x.createRadialGradient(w / 2, h / 2, 6, w / 2, h / 2, w / 2); g.addColorStop(0, '#d6dbe2'); g.addColorStop(0.25, '#5b6068'); g.addColorStop(0.55, '#9aa0a8'); g.addColorStop(1, '#6c7178'); x.fillStyle = g; x.beginPath(); x.arc(w / 2, h / 2, w / 2, 0, 7); x.fill(); for (let k = 0; k < 7; k++) { x.strokeStyle = 'rgba(30,32,36,.35)'; x.lineWidth = 3; x.beginPath(); x.arc(w / 2, h / 2, 18 + k * 6, k, k + 1.2); x.stroke(); } }), transparent: true, opacity: 0.92, side: THREE.DoubleSide }));
    fanBlur.position.z = -0.01; fanBlur.visible = false; fan.add(fanBlur);
    const back = new THREE.Mesh(new THREE.CircleGeometry(0.33, 40), new THREE.MeshStandardMaterial({ color: 0x0a0b0e, roughness: 0.8, side: THREE.DoubleSide })); back.position.z = 0.07; fan.add(back);
    fan.add(rotor); car.add(fan);
    car.userData.fan = fan;
    car.userData.spinFan = (ang, fast = false) => { rotor.rotation.z = ang; rotor.visible = !fast; fanBlur.visible = fast; };
    // tampa de lata de lixo (escondia o ventilador no box): car.userData.binLid.visible = true
    const lid = new THREE.Group(); lid.position.set(0, 0.42, -2.56);
    const disc = new THREE.Mesh(new THREE.CylinderGeometry(0.37, 0.37, 0.05, 40), new THREE.MeshStandardMaterial({ color: 0x9da3ab, roughness: 0.35, metalness: 0.9 })); disc.rotation.x = Math.PI / 2; lid.add(disc);
    for (let k = -2; k <= 2; k++) { const rib = new THREE.Mesh(new THREE.TorusGeometry(0.06 + Math.abs(k) * 0.07, 0.008, 6, 40), disc.material); rib.position.z = -0.03; if (k >= 0) lid.add(rib); }
    const handle = new THREE.Mesh(new THREE.TorusGeometry(0.08, 0.015, 8, 20, Math.PI), new THREE.MeshStandardMaterial({ color: 0x5b6068, metalness: 0.8, roughness: 0.3 })); handle.position.set(0, -0.08, -0.06); handle.rotation.x = Math.PI / 2; lid.add(handle);
    lid.visible = false; car.add(lid); car.userData.binLid = lid;
  }
  // número no topo da tampa do motor
  const nTop = new THREE.Mesh(new THREE.PlaneGeometry(0.30, 0.30), new THREE.MeshBasicMaterial({ map: roundel(opts.number ?? 12), transparent: true }));
  nTop.rotation.x = -Math.PI / 2 + 0.2; nTop.position.set(0, 0.555, -0.80); car.add(nTop); topDecals.push(nTop);

  // ---------- asa dianteira
  if (T.nose === 'shovel') { // Ferrari 312T4: bico "pá", chapa larga e chata na frente
    const shovel = new THREE.Mesh(new THREE.BoxGeometry(1.50, 0.035, 0.46), matBody); shovel.position.set(0, 0.11, 2.10); car.add(shovel);
    const lip = new THREE.Mesh(new THREE.BoxGeometry(1.50, 0.02, 0.10), matAcc); lip.position.set(0, 0.13, 1.90); lip.rotation.x = -0.3; car.add(lip);
    [1, -1].forEach((sx) => { const ep = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.14, 0.42), matDark); ep.position.set(sx * 0.75, 0.15, 2.10); car.add(ep); });
    const nn = new THREE.Mesh(new THREE.PlaneGeometry(0.24, 0.24), new THREE.MeshBasicMaterial({ map: roundel(opts.number ?? 12), transparent: true }));
    nn.rotation.x = -Math.PI / 2; nn.position.set(0, 0.132, 2.12); car.add(nn); topDecals.push(nn);
  } else if (T.nose === 'wide') { // Renault RS10: bico estreito amarelo + asa dianteira larga branca, placas amarelas
    const fwm = new THREE.Mesh(new THREE.BoxGeometry(E76 ? 1.50 : 1.62, 0.03, 0.40), T.noseBody ? matWing : matAcc); fwm.position.set(0, 0.12, 2.02); fwm.rotation.x = -0.08; car.add(fwm);
    const fwf = new THREE.Mesh(new THREE.BoxGeometry(E76 ? 1.50 : 1.62, 0.022, 0.14), T.noseBody ? matAcc : matAcc); fwf.position.set(0, 0.18, 1.80); fwf.rotation.x = -0.45; car.add(fwf);
    [1, -1].forEach((sx) => { const ep = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.18, 0.46), T.noseBody ? matDark : matBody); ep.position.set(sx * (E76 ? 0.75 : 0.81), 0.17, 1.98); car.add(ep); });
    const nn = new THREE.Mesh(new THREE.PlaneGeometry(0.22, 0.22), new THREE.MeshBasicMaterial({ map: roundel(opts.number ?? 15), transparent: true }));
    nn.rotation.x = -Math.PI / 2 + 0.16; nn.position.set(0, 0.36, 1.35); car.add(nn); topDecals.push(nn);
  } else { // bico estreito com aletas
    [1, -1].forEach((sx) => {
      const fin = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.03, 0.34), matWing); fin.position.set(sx * 0.42, 0.18, 1.95); fin.rotation.x = -0.18; fin.rotation.z = sx * 0.06; car.add(fin);
      const ep = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.16, 0.36), matDark); ep.position.set(sx * 0.69, 0.18, 1.95); car.add(ep);
    });
    const nn = new THREE.Mesh(new THREE.PlaneGeometry(0.18, 0.18), new THREE.MeshBasicMaterial({ map: roundel(opts.number ?? 15), transparent: true }));
    nn.rotation.x = -Math.PI / 2 + 0.16; nn.position.set(0, 0.32, 1.45); car.add(nn); topDecals.push(nn);
  }

  // ---------- asa traseira larga e baixa (chapa única + flap), placas laterais grandes
  const rw = new THREE.Group(); rw.position.set(0, 0, -2.05);
  const rwTex = tex(512, 128, (x, w, h) => { x.fillStyle = T.wing; x.fillRect(0, 0, w, h); x.fillStyle = T.wingBand; x.fillRect(0, h * 0.62, w, h * 0.22); });
  const main = new THREE.Mesh(new THREE.BoxGeometry(1.12, 0.03, 0.48), new THREE.MeshStandardMaterial({ map: rwTex, roughness: 0.3, metalness: 0.2 }));
  main.position.y = 1.0; main.rotation.x = 0.16; rw.add(main);
  const flap = new THREE.Mesh(new THREE.BoxGeometry(1.12, 0.025, 0.14), matWing); flap.position.set(0, 1.07, -0.25); flap.rotation.x = 0.5; rw.add(flap);
  [1, -1].forEach((sx) => {
    const ep = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.46, 0.64), T.turbo ? matAcc : matBody); ep.position.set(sx * 0.57, 0.94, -0.05); rw.add(ep);
    rw.add(rod([sx * 0.12, 0.30, 0.25], [sx * 0.16, 0.98, 0.02], 0.022, matDark));
  });
  car.add(rw);

  // ---------- piloto sentado alto: ombros + capacete para fora, para-brisa pequeno
  const shoulders = new THREE.Mesh(new THREE.CapsuleGeometry(0.11, 0.26, 4, 10), new THREE.MeshStandardMaterial({ color: opts.suit ? opts.suit : T.suit ? T.suit : (T.body === '#ffcf0a' ? 0xf2f3f5 : 0xc41016), roughness: 0.7 }));
  shoulders.rotation.z = Math.PI / 2; shoulders.position.set(0, 0.58, 0.02); car.add(shoulders);
  const hDraw = Array.isArray(opts.helmet)
    ? (x, w, h) => { const [b, a1, a2] = opts.helmet; x.fillStyle = b; x.fillRect(0, 0, w, h); x.fillStyle = a1; x.fillRect(0, h * 0.34, w, h * 0.12); x.fillStyle = a2 || a1; x.fillRect(0, h * 0.48, w, h * 0.04); }
    : (HELMETS[opts.helmet] || HELMETS.gil);
  const helmet = new THREE.Mesh(new THREE.SphereGeometry(0.155, 24, 18), new THREE.MeshStandardMaterial({ map: tex(256, 128, hDraw), roughness: 0.15, metalness: 0.15 }));
  helmet.rotation.y = -Math.PI / 2; helmet.position.set(0, 0.80, 0.05); car.add(helmet);
  const visor = new THREE.Mesh(new THREE.SphereGeometry(0.16, 20, 8, Math.PI / 2 - 0.75, 1.5, 1.25, 0.34),
    new THREE.MeshStandardMaterial({ color: 0x1a2232, roughness: 0.08, metalness: 0.8, side: THREE.DoubleSide }));
  visor.position.copy(helmet.position); car.add(visor);
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(0.42, 0.16), new THREE.MeshStandardMaterial({ color: 0xbfd6ea, transparent: true, opacity: 0.35, roughness: 0.05, metalness: 0.3, side: THREE.DoubleSide }));
  screen.position.set(0, 0.60, 0.42); screen.rotation.x = -0.55; car.add(screen);
  [1, -1].forEach((sx) => { // retrovisores
    car.add(rod([sx * 0.26, 0.50, 0.38], [sx * 0.42, 0.58, 0.40], 0.008, matDark));
    const mh = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.06, 0.05), matBody); mh.position.set(sx * 0.43, 0.59, 0.40); car.add(mh);
  });
  const hoop = new THREE.Mesh(new THREE.TorusGeometry(0.13, 0.02, 6, 16, Math.PI), matDark); hoop.position.set(0, 0.62, -0.18); car.add(hoop);
  car.userData.helmet = helmet;

  // ---------- rodas: dianteiras estreitas, traseiras MUITO largas (slicks), aro aparente
  const wheels = [], spokesAll = [], blurs = [];
  const matRubber = new THREE.MeshStandardMaterial({ color: 0x141518, roughness: 0.82 });
  const matRim = new THREE.MeshStandardMaterial({ color: T.rim, metalness: 0.85, roughness: 0.25 });
  const matSide = new THREE.MeshStandardMaterial({ color: 0x1b1c20, roughness: 0.9, side: THREE.DoubleSide });
  const matRimIn = new THREE.MeshStandardMaterial({ color: T.rim, metalness: 0.7, roughness: 0.4, side: THREE.DoubleSide });
  const matSpoke = new THREE.MeshStandardMaterial({ color: T.rim, metalness: 0.9, roughness: 0.2 });
  const matHub = new THREE.MeshStandardMaterial({ color: 0xe6c34a, metalness: 0.9, roughness: 0.25 });
  const WC = [[-0.80, 0.29, 1.38, 0.29, 0.30], [0.80, 0.29, 1.38, 0.29, 0.30], [-0.82, 0.35, -1.40, 0.35, 0.50], [0.82, 0.35, -1.40, 0.35, 0.50]];
  WC.forEach(([wx, wy, wz, rad, wid]) => {
    const wg = new THREE.Group();
    // pneu aberto nas pontas: a tampa do cilindro escondia o aro (bug de 14/12). Laterais = anel de borracha + aro rebaixado.
    const tire = new THREE.Mesh(new THREE.CylinderGeometry(rad, rad, wid, 36, 1, true), matRubber); tire.rotation.z = Math.PI / 2; wg.add(tire);
    const R = rad * 0.6;
    [-1, 1].forEach((s) => {
      const face = s * Math.PI / 2, edge = s * wid / 2;
      const side = new THREE.Mesh(new THREE.RingGeometry(R, rad, 40), matSide); side.rotation.y = face; side.position.x = edge; wg.add(side);
      const sh = new THREE.Mesh(new THREE.TorusGeometry(rad - 0.03, 0.03, 8, 36), matRubber); sh.rotation.y = Math.PI / 2; sh.position.x = edge - s * 0.02; wg.add(sh);
      const lip = new THREE.Mesh(new THREE.TorusGeometry(R, 0.016, 8, 40), matRim); lip.rotation.y = Math.PI / 2; lip.position.x = edge; wg.add(lip);
      const barrel = new THREE.Mesh(new THREE.CylinderGeometry(R, R, 0.07, 36, 1, true), matRimIn); barrel.rotation.z = Math.PI / 2; barrel.position.x = edge - s * 0.035; wg.add(barrel);
      const rimFace = new THREE.Mesh(new THREE.CircleGeometry(R, 36), matRim); rimFace.rotation.y = face; rimFace.position.x = edge - s * 0.07; wg.add(rimFace);
      const spokes = new THREE.Group();
      for (let k = 0; k < 5; k++) {
        const sp = new THREE.Mesh(new THREE.BoxGeometry(0.03, R * 0.78, 0.07), matSpoke);
        sp.position.y = R * 0.45; const piv = new THREE.Group(); piv.rotation.x = (k * 2 * Math.PI) / 5; piv.add(sp); spokes.add(piv);
        const hole = new THREE.Mesh(new THREE.CircleGeometry(R * 0.16, 16), matBlack); hole.rotation.y = face; hole.position.set(s * 0.001, Math.cos((k + 0.5) * 2 * Math.PI / 5) * R * 0.55, Math.sin((k + 0.5) * 2 * Math.PI / 5) * R * 0.55); spokes.add(hole);
      }
      const hub = new THREE.Mesh(new THREE.CylinderGeometry(R * 0.22, R * 0.26, 0.05, 6), matHub); hub.rotation.z = Math.PI / 2; hub.position.x = s * 0.02; spokes.add(hub);
      spokes.position.x = edge - s * 0.065; wg.add(spokes); spokesAll.push(spokes);
      const blur = new THREE.Mesh(new THREE.RingGeometry(R * 0.2, R * 0.96, 32), new THREE.MeshBasicMaterial({ color: 0x8a8f99, transparent: true, opacity: 0.6, side: THREE.DoubleSide }));
      blur.rotation.y = face; blur.position.x = edge - s * 0.05; blur.visible = false; wg.add(blur); blurs.push(blur);
    });
    wg.position.set(wx, wy, wz); car.add(wg); wheels.push(wg);
    const sx = Math.sign(wx), ix = wx - sx * (wid / 2 + 0.03);
    car.add(rod([sx * 0.24, 0.36, wz + 0.12], [ix, wy + 0.07, wz], 0.012, matDark));
    car.add(rod([sx * 0.24, 0.36, wz - 0.14], [ix, wy + 0.07, wz], 0.012, matDark));
    car.add(rod([sx * 0.24, 0.16, wz + 0.14], [ix, wy - 0.08, wz], 0.012, matDark));
    car.add(rod([sx * 0.24, 0.16, wz - 0.16], [ix, wy - 0.08, wz], 0.012, matDark));
  });
  let lastDist = null;
  car.userData.spinWheels = (dist) => {
    const fast = lastDist !== null && Math.abs(dist - lastDist) > 0.35; lastDist = dist;
    wheels.forEach((w) => { w.rotation.x = dist / 0.33; });
    spokesAll.forEach((s) => { s.visible = !fast; }); blurs.forEach((b) => { b.visible = fast; });
  };
  car.userData.wheels = wheels;

  // ---------- fumaça de pneu travado (roda dianteira direita, a que trava na freada) e faíscas de toque
  SOFT = SOFT || softTex();
  const smoke = new THREE.Group();
  for (let i = 0; i < 18; i++) { const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: SOFT, transparent: true, depthWrite: false, opacity: 0 })); sp.userData.k = i; smoke.add(sp); }
  smoke.visible = false; car.add(smoke); car.userData.smoke = smoke;
  car.userData.setLockSmoke = (t, k = 1, side = 1) => {
    smoke.visible = k > 0.01;
    smoke.children.forEach((sp) => {
      const i = sp.userData.k, ph = ((t * 1.6 + i * 0.0557) % 1);
      sp.position.set(side * (0.80 + ph * 0.5) + Math.sin(i * 7.1) * 0.15, 0.2 + ph * 1.0, 1.38 - ph * 4.2);
      const s = 0.4 + ph * 2.0; sp.scale.set(s, s * 0.8, 1); sp.material.opacity = 0.65 * (1 - ph) * k;
    });
  };
  const sparkGeo = new THREE.BufferGeometry(); const sparkPos = new Float32Array(40 * 6);
  sparkGeo.setAttribute('position', new THREE.BufferAttribute(sparkPos, 3));
  const sparks = new THREE.LineSegments(sparkGeo, new THREE.LineBasicMaterial({ color: 0xffd36a, transparent: true, opacity: 0.95 }));
  sparks.visible = false; car.add(sparks); car.userData.sparks = sparks;
  car.userData.setSparks = (t, k = 1, side = 1, z = 1.38) => {
    sparks.visible = k > 0.01; sparks.material.opacity = 0.95 * k;
    for (let i = 0; i < 40; i++) {
      const ph = ((t * 3.1 + i * 0.173) % 1), a = i * 2.39;
      const x0 = side * 0.95, y0 = 0.25, z0 = z;
      const vx = side * (0.4 + (i % 5) * 0.12), vy = 0.6 + (i % 7) * 0.15, vz = -1.6 - (i % 3) * 0.6;
      const x = x0 + vx * ph + Math.sin(a) * 0.05, y = y0 + vy * ph - 1.5 * ph * ph, zz = z0 + vz * ph;
      sparkPos.set([x, Math.max(0.02, y), zz, x - vx * 0.05, Math.max(0.02, y - vy * 0.05), zz - vz * 0.05], i * 6);
    }
    sparkGeo.attributes.position.needsUpdate = true;
  };
  // números de cima colados na carenagem: acha a superfície por raio de cima para baixo e segue a inclinação dela
  // (o número do bico ficava meio enterrado no bico inclinado: bug de 15/12)
  car.updateMatrixWorld(true);
  const solids = []; car.traverse((o) => { if (o.isMesh && !topDecals.includes(o) && !(o.material && o.material.transparent)) solids.push(o); });
  const ray = new THREE.Raycaster(); const down = new THREE.Vector3(0, -1, 0);
  topDecals.forEach((d) => {
    const hit = (dz) => { ray.set(new THREE.Vector3(d.position.x, 3, d.position.z + dz), down); return ray.intersectObjects(solids, false)[0]; };
    const h0 = hit(0), hf = hit(0.08), hb = hit(-0.08);
    if (!h0) return;
    const slope = hf && hb ? Math.atan2(hf.point.y - hb.point.y, 0.16) : 0;
    d.position.y = h0.point.y + 0.012; d.rotation.set(-Math.PI / 2 - slope, 0, 0);
    d.material.polygonOffset = true; d.material.polygonOffsetFactor = -4; d.material.depthWrite = false;
  });
  return car;
}

export const TEAMS_1979 = TEAMS;
