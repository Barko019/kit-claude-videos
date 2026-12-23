/**
 * Carros de F1 de 1976, mais detalhados (Ferrari 312T2 como referência de silhueta).
 *
 * build1976Car({ team, number, helmet })
 *   team: 'ferrari312t2' | 'mclarenM23' | 'surteesTS19' | 'hesketh308' | 'wolfwilliams' | objeto { body, accent, dark, wingBand }
 *   helmet: ['#base', '#faixa1', '#faixa2']
 * Retorna THREE.Group (+Z = frente, chão em y = 0) com:
 *   userData.spinWheels(dist), userData.wheels, userData.helmet,
 *   userData.setBurn(k 0..1)  -> escurece a pintura (fuligem) e deixa fosca; 1 = carcaça queimada,
 *   userData.firePoints       -> fontes de fogo prontas para createFireFX (tanque atrás do cockpit, laterais, motor).
 *
 * Silhueta 1976: bico estreito e baixo com asa dianteira inteira na ponta; tomadas NACA no alto do monocoque
 * (depois da proibição do airbox alto, GP da Espanha 1976); laterais de radiador do cockpit até as rodas traseiras;
 * boxer de 12 cilindros exposto com escapamentos; asa traseira em pilar central sobre o câmbio; pneus de perfil
 * arredondado (torno) com faixa clara na lateral; aros de 5 raios; retrovisores em haste; para-brisa envolvente;
 * piloto com ombros e capacete para fora. Pintura com verniz (MeshPhysicalMaterial clearcoat).
 * Sem logotipos reais: só blocos de cor da época e números.
 */
import * as THREE from './vendor/three.module.js';

const TEAMS = {
  ferrari312t2: { body: '#c8100f', accent: '#f4f4f2', dark: '#17181c', wingBand: '#f4f4f2', suit: '#c41016', rim: 0xb9bcc2 },
  mclarenM23: { body: '#f2f2ef', accent: '#e33219', dark: '#17181c', wingBand: '#e33219', suit: '#f2f2ef', rim: 0xb9bcc2, podColor: '#e33219' },
  surteesTS19: { body: '#f2f2ef', accent: '#1b3f9a', dark: '#17181c', wingBand: '#1b3f9a', suit: '#f2f2ef', rim: 0xb9bcc2 },
  hesketh308: { body: '#17181c', accent: '#d61b1b', dark: '#0b0c0e', wingBand: '#f2f2ef', suit: '#17181c', rim: 0xb9bcc2, podColor: '#f2f2ef' },
  wolfwilliams: { body: '#1d3f9a', accent: '#f2f2ef', dark: '#17181c', wingBand: '#f2f2ef', suit: '#1d3f9a', rim: 0xb9bcc2 },
};

function tex(w, h, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}
// loft de seções superelípticas [z, meiaLargura, yBaixo, yTopo, expoenteTopo]
function loft(st, M = 36) {
  const zA = st[0][0], zB = st[st.length - 1][0]; const pos = [], uv = [], idx = [];
  st.forEach(([z, hw, yb, yt, nT = 3.0]) => {
    const mid = (yb + yt) / 2, hh = (yt - yb) / 2;
    for (let k = 0; k <= M; k++) {
      const th = -Math.PI / 2 + (2 * Math.PI * k) / M, c = Math.cos(th), s = Math.sin(th); const n = s < 0 ? 7 : nT;
      pos.push(hw * Math.sign(c) * Math.abs(c) ** (2 / n), mid + hh * Math.sign(s) * Math.abs(s) ** (2 / n), z); uv.push(k / M, (z - zB) / (zA - zB));
    }
  });
  const R = M + 1;
  for (let i = 0; i < st.length - 1; i++) for (let k = 0; k < M; k++) { const a = i * R + k; idx.push(a, a + R, a + 1, a + 1, a + R, a + R + 1); }
  [0, st.length - 1].forEach((i) => { const [z, , yb, yt] = st[i]; const ci = pos.length / 3; pos.push(0, (yb + yt) / 2, z); uv.push(0.5, 0.5); for (let k = 0; k < M; k++) idx.push(ci, i * R + k, i * R + k + 1); });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
const rod = (a, b, r, mat) => {
  const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b);
  const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, A.distanceTo(B), 8), mat);
  m.position.copy(A).add(B).multiplyScalar(0.5); m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), B.clone().sub(A).normalize()); return m;
};
const roundel = (n) => tex(256, 256, (x, w, h) => {
  x.clearRect(0, 0, w, h); x.fillStyle = '#ffffff'; x.beginPath(); x.arc(w / 2, h / 2, w * 0.47, 0, 7); x.fill();
  x.fillStyle = '#111111'; x.font = '900 150px "Segoe UI", Arial'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(String(n), w / 2, h / 2 + 8);
});
// perfil do pneu (meia seção) girado em torno do eixo: lateral arredondada, banda de rodagem lisa (slick)
function tireGeo(R, W) {
  const rIn = R * 0.62, hw = W / 2, cr = Math.min(0.075, W * 0.24), pts = [];
  pts.push(new THREE.Vector2(rIn, -hw * 0.96));
  pts.push(new THREE.Vector2(R * 0.8, -hw * 1.01)); // lateral levemente abaulada
  for (let i = 0; i <= 8; i++) { const a = -Math.PI / 2 + (Math.PI / 2) * (i / 8); pts.push(new THREE.Vector2(R - cr + Math.cos(a) * cr, -hw + cr + Math.sin(a) * cr)); }
  for (let i = 0; i <= 8; i++) { const a = (Math.PI / 2) * (i / 8); pts.push(new THREE.Vector2(R - cr + Math.cos(a) * cr, hw - cr + Math.sin(a) * cr)); }
  pts.push(new THREE.Vector2(R * 0.8, hw * 1.01));
  pts.push(new THREE.Vector2(rIn, hw * 0.96));
  const g = new THREE.LatheGeometry(pts, 56); g.rotateZ(Math.PI / 2); return g; // eixo = X
}

export function build1976Car(opts = {}) {
  const T = typeof opts.team === 'object' ? opts.team : (TEAMS[opts.team] || TEAMS.ferrari312t2);
  const car = new THREE.Group();
  const paint = new THREE.MeshPhysicalMaterial({ color: T.body, roughness: 0.32, metalness: 0.08, clearcoat: 1.0, clearcoatRoughness: 0.06 });
  const podPaint = T.podColor ? new THREE.MeshPhysicalMaterial({ color: T.podColor, roughness: 0.32, metalness: 0.08, clearcoat: 1.0, clearcoatRoughness: 0.06 }) : paint;
  const accent = new THREE.MeshPhysicalMaterial({ color: T.accent, roughness: 0.35, clearcoat: 0.8, clearcoatRoughness: 0.1 });
  const dark = new THREE.MeshStandardMaterial({ color: T.dark, roughness: 0.55, metalness: 0.3 });
  const black = new THREE.MeshStandardMaterial({ color: 0x060708, roughness: 0.8 });
  const alu = new THREE.MeshStandardMaterial({ color: 0xa7acb4, roughness: 0.28, metalness: 0.95 });
  const engineMat = new THREE.MeshStandardMaterial({ color: 0x2b2d32, roughness: 0.45, metalness: 0.7 });
  const exhaust = new THREE.MeshStandardMaterial({ color: 0x8a6e58, roughness: 0.35, metalness: 0.9 });
  const paintMats = [paint, podPaint, accent];
  const baseCols = paintMats.map((m) => m.color.clone());

  // ---------------- monocoque: bico baixo e estreito até o cockpit, cockpit e carenagem do tanque
  const mono = loft([
    [2.12, 0.06, 0.11, 0.17, 2.4], [1.90, 0.11, 0.10, 0.22, 4], [1.45, 0.15, 0.10, 0.29, 5], [1.00, 0.19, 0.10, 0.36, 5], [0.62, 0.23, 0.10, 0.44, 5],
    [0.30, 0.27, 0.10, 0.50, 5], [-0.10, 0.28, 0.10, 0.51, 5], [-0.45, 0.27, 0.11, 0.55, 5], [-0.80, 0.24, 0.12, 0.50, 5], [-1.10, 0.18, 0.14, 0.40, 5], [-1.25, 0.12, 0.16, 0.32, 4],
  ], 40);
  const body = new THREE.Mesh(mono, paint); body.castShadow = true; car.add(body);
  // abertura do cockpit (borda escura) e encosto
  const cockpit = new THREE.Mesh(new THREE.CircleGeometry(1, 32), black); cockpit.scale.set(0.22, 0.42, 1); cockpit.rotation.x = -Math.PI / 2 + 0.04; cockpit.position.set(0, 0.545, 0.05); car.add(cockpit);
  const rim_ = new THREE.Mesh(new THREE.TorusGeometry(1, 0.06, 6, 32), dark); rim_.scale.set(0.23, 0.43, 0.5); rim_.rotation.x = -Math.PI / 2 + 0.04; rim_.position.set(0, 0.55, 0.05); car.add(rim_);
  // tomadas NACA no alto do monocoque (marca do 312T2 depois do fim do airbox alto)
  [1, -1].forEach((sx) => {
    const naca = new THREE.Shape(); naca.moveTo(0, 0); naca.lineTo(0.05, 0.22); naca.lineTo(-0.05, 0.22); naca.closePath();
    const m = new THREE.Mesh(new THREE.ShapeGeometry(naca), black); m.rotation.x = -Math.PI / 2 + 0.18; m.position.set(sx * 0.15, 0.47, 0.82); car.add(m);
  });
  // faixa clara fina no bico (bloco de cor da época, sem logo)
  const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.006, 0.9), accent); stripe.position.set(0, 0.335, 1.38); stripe.rotation.x = 0.17; car.add(stripe);

  // ---------------- asa dianteira inteira na ponta do bico, com placas laterais
  const fw = new THREE.Group(); fw.position.set(0, 0.13, 1.98);
  const fwMain = new THREE.Mesh(new THREE.BoxGeometry(1.52, 0.028, 0.36), paint); fwMain.rotation.x = -0.06; fw.add(fwMain);
  const fwFlap = new THREE.Mesh(new THREE.BoxGeometry(1.52, 0.02, 0.12), paint); fwFlap.position.set(0, 0.045, -0.2); fwFlap.rotation.x = -0.42; fw.add(fwFlap);
  [1, -1].forEach((sx) => { const ep = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.17, 0.44), dark); ep.position.set(sx * 0.77, 0.04, -0.03); fw.add(ep); });
  car.add(fw);
  const nNose = new THREE.Mesh(new THREE.PlaneGeometry(0.2, 0.2), new THREE.MeshBasicMaterial({ map: roundel(opts.number ?? 1), transparent: true }));
  nNose.rotation.x = -Math.PI / 2 + 0.17; nNose.position.set(0, 0.29, 1.62); car.add(nNose);

  // ---------------- laterais de radiador (do cockpit até antes das rodas traseiras)
  [1, -1].forEach((sx) => {
    const pod = loft([[0.40, 0.08, 0.13, 0.20, 6], [0.30, 0.20, 0.11, 0.30, 7], [-0.10, 0.23, 0.10, 0.36, 7], [-0.55, 0.24, 0.10, 0.43, 7], [-0.92, 0.22, 0.11, 0.45, 7], [-1.06, 0.12, 0.13, 0.36, 6]], 32); // cunha: sobe para trás
    const p = new THREE.Mesh(pod, podPaint); p.position.x = sx * 0.48; p.castShadow = true; car.add(p);
    const inlet = new THREE.Mesh(new THREE.PlaneGeometry(0.36, 0.17), black); inlet.position.set(sx * 0.50, 0.21, 0.36); inlet.rotation.y = sx * 0.25; car.add(inlet);
    const grille = new THREE.Mesh(new THREE.PlaneGeometry(0.33, 0.14), new THREE.MeshStandardMaterial({ map: tex(64, 32, (x, w, h) => { x.fillStyle = '#0c0d10'; x.fillRect(0, 0, w, h); x.strokeStyle = '#4a4d55'; x.lineWidth = 2; for (let i = 2; i < w; i += 5) { x.beginPath(); x.moveTo(i, 0); x.lineTo(i, h); x.stroke(); } }), roughness: 0.6, metalness: 0.5 }));
    grille.position.set(sx * 0.50, 0.21, 0.362); grille.rotation.y = sx * 0.25; car.add(grille);
    const band = new THREE.Mesh(new THREE.BoxGeometry(0.008, 0.05, 1.2), accent); band.position.set(sx * 0.722, 0.31, -0.33); car.add(band);
    const np = new THREE.Mesh(new THREE.PlaneGeometry(0.28, 0.28), new THREE.MeshBasicMaterial({ map: roundel(opts.number ?? 1), transparent: true }));
    np.position.set(sx * 0.723, 0.27, -0.45); np.rotation.y = sx * Math.PI / 2; car.add(np);
  });

  // ---------------- santo antônio, tampa do tanque e motor boxer exposto
  const hoop = new THREE.Mesh(new THREE.TorusGeometry(0.15, 0.025, 8, 20, Math.PI), dark); hoop.position.set(0, 0.62, -0.32); car.add(hoop);
  [1, -1].forEach((sx) => car.add(rod([sx * 0.15, 0.62, -0.32], [sx * 0.22, 0.36, -0.62], 0.018, dark)));
  // boxer de 12 cilindros: dois blocos baixos e largos com tampas de cabeçote
  [1, -1].forEach((sx) => {
    const bank = new THREE.Mesh(new THREE.BoxGeometry(0.20, 0.17, 0.72), engineMat); bank.position.set(sx * 0.30, 0.27, -1.42); car.add(bank);
    const cam_ = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.06, 0.70), alu); cam_.position.set(sx * 0.40, 0.33, -1.42); car.add(cam_);
    for (let k = 0; k < 6; k++) { // coletores de escape
      const z = -1.12 - k * 0.11; car.add(rod([sx * 0.40, 0.20, z], [sx * 0.46, 0.14, z - 0.05], 0.018, exhaust));
    }
    const pipe = rod([sx * 0.44, 0.14, -1.70], [sx * 0.34, 0.24, -2.15], 0.035, exhaust); car.add(pipe);
    const mouth = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.035, 0.08, 14, 1, true), exhaust); mouth.rotation.x = Math.PI / 2 - 0.2; mouth.position.set(sx * 0.33, 0.25, -2.18); car.add(mouth);
  });
  const crank = new THREE.Mesh(new THREE.BoxGeometry(0.40, 0.16, 0.78), engineMat); crank.position.set(0, 0.22, -1.42); car.add(crank);
  const intake = new THREE.Mesh(new THREE.BoxGeometry(0.30, 0.08, 0.5), black); intake.position.set(0, 0.36, -1.40); car.add(intake);
  const gearbox = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.22, 0.34), alu); gearbox.position.set(0, 0.24, -1.94); car.add(gearbox);
  const oil = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.18, 0.06), black); oil.position.set(0, 0.36, -2.14); car.add(oil);

  // ---------------- asa traseira em pilar central
  const rw = new THREE.Group(); rw.position.set(0, 0, -2.08);
  const rwTex = tex(512, 128, (x, w, h) => { x.fillStyle = T.body; x.fillRect(0, 0, w, h); x.fillStyle = T.wingBand; x.fillRect(0, h * 0.58, w, h * 0.2); });
  const rwMain = new THREE.Mesh(new THREE.BoxGeometry(1.06, 0.03, 0.44), new THREE.MeshPhysicalMaterial({ map: rwTex, roughness: 0.32, clearcoat: 1, clearcoatRoughness: 0.08 })); rwMain.position.y = 0.95; rwMain.rotation.x = 0.14; rw.add(rwMain);
  const rwFlap = new THREE.Mesh(new THREE.BoxGeometry(1.06, 0.022, 0.13), paint); rwFlap.position.set(0, 1.02, -0.24); rwFlap.rotation.x = 0.55; rw.add(rwFlap);
  [1, -1].forEach((sx) => { const ep = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.40, 0.6), paint); ep.position.set(sx * 0.535, 0.92, -0.04); rw.add(ep); });
  const pylon = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.62, 0.26), dark); pylon.position.set(0, 0.62, 0.08); rw.add(pylon);
  car.add(rw);
  const nTop = new THREE.Mesh(new THREE.PlaneGeometry(0.24, 0.24), new THREE.MeshBasicMaterial({ map: roundel(opts.number ?? 1), transparent: true }));
  nTop.rotation.x = -Math.PI / 2 + 0.25; nTop.position.set(0, 0.47, -0.92); car.add(nTop);

  // ---------------- piloto, para-brisa, volante e retrovisores
  const shoulders = new THREE.Mesh(new THREE.CapsuleGeometry(0.1, 0.24, 4, 10), new THREE.MeshStandardMaterial({ color: T.suit, roughness: 0.75 }));
  shoulders.rotation.z = Math.PI / 2; shoulders.position.set(0, 0.58, -0.12); car.add(shoulders);
  const [hb, h1, h2] = opts.helmet || ['#d61b1b', '#f4f6fa', '#d61b1b'];
  const hTex = tex(256, 128, (x, w, h) => { x.fillStyle = hb; x.fillRect(0, 0, w, h); x.fillStyle = h1; x.fillRect(0, h * 0.34, w, h * 0.12); x.fillStyle = h2; x.fillRect(0, h * 0.48, w, h * 0.04); });
  const helmet = new THREE.Mesh(new THREE.SphereGeometry(0.15, 28, 20), new THREE.MeshPhysicalMaterial({ map: hTex, roughness: 0.18, clearcoat: 1, clearcoatRoughness: 0.05 }));
  helmet.rotation.y = -Math.PI / 2; helmet.position.set(0, 0.78, -0.05); car.add(helmet);
  const visor = new THREE.Mesh(new THREE.SphereGeometry(0.155, 20, 8, Math.PI / 2 - 0.75, 1.5, 1.25, 0.34), new THREE.MeshStandardMaterial({ color: 0x1a2232, roughness: 0.06, metalness: 0.85, side: THREE.DoubleSide }));
  visor.position.copy(helmet.position); car.add(visor);
  const screenGeo = new THREE.CylinderGeometry(0.26, 0.26, 0.14, 24, 1, true, -0.9, 1.8); const screen = new THREE.Mesh(screenGeo, new THREE.MeshPhysicalMaterial({ color: 0xcfe0ef, transparent: true, opacity: 0.32, roughness: 0.02, transmission: 0.0, side: THREE.DoubleSide }));
  screen.position.set(0, 0.6, 0.2); screen.rotation.x = -0.35; car.add(screen);
  const wheelSt = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.015, 6, 20), black); wheelSt.position.set(0, 0.54, 0.22); wheelSt.rotation.x = -0.9; car.add(wheelSt);
  [1, -1].forEach((sx) => {
    car.add(rod([sx * 0.27, 0.48, 0.42], [sx * 0.42, 0.6, 0.44], 0.008, dark));
    const mh = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.065, 0.05), paint); mh.position.set(sx * 0.44, 0.61, 0.44); car.add(mh);
    const mg = new THREE.Mesh(new THREE.PlaneGeometry(0.1, 0.05), new THREE.MeshStandardMaterial({ color: 0xbcd0e0, metalness: 1, roughness: 0.05 })); mg.position.set(sx * 0.44, 0.61, 0.414); mg.rotation.y = Math.PI; car.add(mg);
  });
  car.userData.helmet = helmet;

  // ---------------- rodas: pneus de perfil arredondado, faixa clara na lateral, aros de 5 raios
  const rubber = new THREE.MeshStandardMaterial({ color: 0x111214, roughness: 0.86 });
  const rimMat = new THREE.MeshStandardMaterial({ color: T.rim, roughness: 0.22, metalness: 0.95 });
  const sideBand = new THREE.MeshStandardMaterial({ color: 0xd8d8d2, roughness: 0.7 });
  const wheels = [], spokesAll = [], blurs = [];
  const WC = [[-0.72, 0.29, 1.28, 0.29, 0.26], [0.72, 0.29, 1.28, 0.29, 0.26], [-0.74, 0.33, -1.28, 0.33, 0.44], [0.74, 0.33, -1.28, 0.33, 0.44]];
  WC.forEach(([wx, wy, wz, R, W]) => {
    const wg = new THREE.Group();
    const tire = new THREE.Mesh(tireGeo(R, W), rubber); tire.castShadow = true; wg.add(tire);
    [-1, 1].forEach((s) => {
      const band = new THREE.Mesh(new THREE.TorusGeometry(R * 0.82, 0.006, 4, 48), sideBand); band.rotation.y = Math.PI / 2; band.position.x = s * (W / 2 - 0.005); wg.add(band);
      const disc = new THREE.Mesh(new THREE.CircleGeometry(R * 0.6, 32), dark); disc.rotation.y = s * Math.PI / 2; disc.position.x = s * (W / 2 - 0.05); wg.add(disc);
      const lip = new THREE.Mesh(new THREE.TorusGeometry(R * 0.6, 0.012, 6, 36), rimMat); lip.rotation.y = Math.PI / 2; lip.position.x = s * (W / 2 - 0.03); wg.add(lip);
      const spokes = new THREE.Group();
      for (let k = 0; k < 5; k++) { const sp = new THREE.Mesh(new THREE.BoxGeometry(0.02, R * 0.5, 0.06), rimMat); sp.position.y = R * 0.3; const piv = new THREE.Group(); piv.rotation.x = (k * 2 * Math.PI) / 5; piv.add(sp); spokes.add(piv); }
      const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.03, 12), rimMat); hub.rotation.z = Math.PI / 2; spokes.add(hub);
      spokes.position.x = s * (W / 2 - 0.045); wg.add(spokes); spokesAll.push(spokes);
      const blur = new THREE.Mesh(new THREE.RingGeometry(R * 0.08, R * 0.6, 32), new THREE.MeshBasicMaterial({ color: 0x6d7078, transparent: true, opacity: 0.55, side: THREE.DoubleSide }));
      blur.rotation.y = Math.PI / 2; blur.position.x = s * (W / 2 - 0.04); blur.visible = false; wg.add(blur); blurs.push(blur);
    });
    wg.position.set(wx, wy, wz); car.add(wg); wheels.push(wg);
    const sx = Math.sign(wx), ix = wx - sx * (W / 2 + 0.03);
    car.add(rod([sx * 0.22, 0.34, wz + 0.16], [ix, wy + 0.06, wz], 0.012, dark), rod([sx * 0.22, 0.34, wz - 0.16], [ix, wy + 0.06, wz], 0.012, dark));
    car.add(rod([sx * 0.22, 0.15, wz + 0.18], [ix, wy - 0.08, wz], 0.012, dark), rod([sx * 0.22, 0.15, wz - 0.18], [ix, wy - 0.08, wz], 0.012, dark));
    if (wz < 0) { const spring = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.26, 10), new THREE.MeshStandardMaterial({ color: 0xd6b23a, roughness: 0.4, metalness: 0.6 })); spring.position.set(sx * 0.4, 0.38, wz + 0.05); spring.rotation.z = sx * 0.7; car.add(spring); }
  });
  let lastDist = null;
  car.userData.spinWheels = (dist) => {
    const fast = lastDist !== null && Math.abs(dist - lastDist) > 0.35; lastDist = dist;
    wheels.forEach((w) => { w.rotation.x = dist / 0.31; });
    spokesAll.forEach((s) => { s.visible = !fast; }); blurs.forEach((b) => { b.visible = fast; });
  };
  car.userData.wheels = wheels;

  // ---------------- queimado: pintura vai para fuligem (escura, fosca, sem verniz)
  const soot = new THREE.Color(0x1a1412), ember = new THREE.Color(0x3a140a);
  car.userData.setBurn = (k = 0) => {
    paintMats.forEach((m, i) => {
      m.color.copy(baseCols[i]).lerp(i === 2 ? soot : ember, Math.min(1, k * 0.85)).lerp(soot, Math.max(0, k - 0.5) * 1.6);
      m.roughness = 0.32 + k * 0.6; m.clearcoat = 1 - k; m.metalness = 0.08 * (1 - k);
    });
    shoulders.material.color.set(T.suit).lerp(soot, k * 0.7);
  };
  // fontes de fogo em coordenadas do carro: tanque atrás do cockpit, laterais e motor
  car.userData.firePoints = [
    { x: 0, y: 0.45, z: -0.55, w: 1.3, h: 2.4, k: 1.0 },
    { x: 0.45, y: 0.35, z: -0.25, w: 0.9, h: 1.8, k: 0.9 },
    { x: -0.45, y: 0.35, z: -0.45, w: 0.9, h: 1.9, k: 0.95 },
    { x: 0, y: 0.35, z: -1.35, w: 1.0, h: 1.6, k: 0.8 },
    { x: 0.1, y: 0.5, z: 0.15, w: 0.7, h: 1.5, k: 0.7 },
  ];
  return car;
}

export const TEAMS_1976 = TEAMS;
