/**
 * Torcida 2D "bean" (recortes de papel) para arquibancadas — substitui bonecos de cápsula.
 * Estilo das referências: mini personagens com cabeça grande, contorno escuro, camisas coloridas,
 * densos, cada um com pose própria (calmo / comemorando / vaiando) e bandeiras.
 *
 * const crowd = buildCrowd2D({ rows: [{ x, y, z0, z1 }], spacing: 0.6, size: 0.9, facing: Math.PI/2 })
 * crowd.setPalette('austria' | 'brasil' | 'tifosi' | 'usa' | ['#hex', ...])
 * crowd.update(t, mode)   // mode: 'calm' | 'cheer' | 'boo'
 * Um único draw call (quads mesclados, UV trocado por pose) + bandeiras.
 */
import * as THREE from './vendor/three.module.js';

const SKINS = ['#f2d5b8', '#e8c39e', '#c68e65', '#a86f48', '#8d5838', '#f5dcc4'];
const HAIRS = ['#2a1c12', '#5a3a22', '#c99a4a', '#1a1a1a', '#8a8f99', '#7a3a18'];
export const CROWD_PALETTES = {
  austria: ['#d91e26', '#f2f4f8', '#d91e26', '#1b4fb8', '#ffdf00', '#2b2f3a'],
  brasil: ['#ffdf00', '#199e49', '#ffdf00', '#1b4fb8', '#f2f4f8', '#199e49'],
  tifosi: ['#d91e26', '#d91e26', '#ffdf00', '#d91e26', '#f2f4f8', '#d91e26'],
  usa: ['#1b4fb8', '#f2f4f8', '#d91e26', '#1b4fb8', '#f2f4f8', '#2b2f3a'],
};
const NV = 12, NP = 3, CW = 128, CH = 176;
const INK = '#16181f';

function drawFan(x, ox, v, pose, shirt, cap) {
  const skin = SKINS[(v * 5) % SKINS.length], hair = HAIRS[(v * 7) % HAIRS.length];
  const cx = ox + CW / 2, headY = 52, r = 31;
  x.lineJoin = 'round'; x.lineCap = 'round';
  // braços (atrás do corpo quando levantados)
  const arm = (sx, ex, ey) => {
    x.strokeStyle = INK; x.lineWidth = 17; x.beginPath(); x.moveTo(cx + sx * 26, 108); x.lineTo(ex, ey); x.stroke();
    x.strokeStyle = shirt; x.lineWidth = 11; x.beginPath(); x.moveTo(cx + sx * 26, 108); x.lineTo(ex, ey); x.stroke();
    x.fillStyle = skin; x.strokeStyle = INK; x.lineWidth = 4; x.beginPath(); x.arc(ex, ey, 9, 0, 7); x.fill(); x.stroke();
  };
  if (pose === 1) { arm(-1, cx - 46, 26); arm(1, cx + 46, 22); }
  // tronco
  x.fillStyle = shirt; x.strokeStyle = INK; x.lineWidth = 5;
  x.beginPath(); x.moveTo(cx - 34, CH); x.quadraticCurveTo(cx - 38, 96, cx - 18, 88); x.lineTo(cx + 18, 88); x.quadraticCurveTo(cx + 38, 96, cx + 34, CH); x.closePath(); x.fill(); x.stroke();
  // gola
  x.fillStyle = 'rgba(0,0,0,0.18)'; x.beginPath(); x.ellipse(cx, 90, 12, 5, 0, 0, Math.PI); x.fill();
  if (pose === 0) { arm(-1, cx - 30, 150); arm(1, cx + 30, 150); }
  if (pose === 2) { arm(-1, cx - 13, headY + 24); arm(1, cx + 13, headY + 24); } // mãos em concha na boca
  // cabeça
  x.fillStyle = skin; x.strokeStyle = INK; x.lineWidth = 5;
  x.beginPath(); x.ellipse(cx, headY, r, r * 1.05, 0, 0, 7); x.fill(); x.stroke();
  x.fillStyle = 'rgba(120,60,30,0.16)'; x.beginPath(); x.ellipse(cx + 8, headY + 6, r * 0.75, r * 0.8, 0, 0, 7); x.fill();
  // cabelo / boné
  const style = v % 5;
  if (cap) {
    x.fillStyle = cap; x.beginPath(); x.ellipse(cx, headY - 12, r + 1, r * 0.72, 0, Math.PI, 0); x.fill(); x.stroke();
    x.beginPath(); x.ellipse(cx + 16, headY - 12, 24, 6, 0, 0, 7); x.fill(); x.stroke();
  } else if (style === 0) { x.fillStyle = hair; x.beginPath(); x.ellipse(cx, headY - 14, r + 2, r * 0.7, 0, Math.PI, 0); x.fill(); x.stroke(); }
  else if (style === 1) { x.fillStyle = hair; x.beginPath(); x.ellipse(cx, headY - 8, r + 6, r * 0.95, 0, Math.PI * 1.02, -0.02); x.lineTo(cx + r + 6, headY + 22); x.lineTo(cx + r - 4, headY + 22); x.lineTo(cx + r - 6, headY - 6); x.lineTo(cx - r + 6, headY - 6); x.lineTo(cx - r + 4, headY + 22); x.lineTo(cx - r - 6, headY + 22); x.closePath(); x.fill(); x.stroke(); }
  else if (style === 2) { x.fillStyle = hair; for (let i = -3; i <= 3; i++) { x.beginPath(); x.arc(cx + i * 9, headY - r * 0.82 + Math.abs(i) * 3, 10, 0, 7); x.fill(); } }
  else if (style === 3) { x.fillStyle = hair; x.beginPath(); x.ellipse(cx, headY - 18, r * 0.9, r * 0.45, 0, Math.PI, 0); x.fill(); }
  // rosto
  const angry = pose === 2;
  x.fillStyle = INK;
  [-1, 1].forEach((s) => {
    x.beginPath(); x.ellipse(cx + s * 11, headY + 2, 4.2, 6, 0, 0, 7); x.fill();
    x.lineWidth = 4; x.strokeStyle = INK; x.beginPath();
    if (angry) { x.moveTo(cx + s * 18, headY - 12); x.lineTo(cx + s * 5, headY - 6); } else { x.moveTo(cx + s * 17, headY - 11); x.quadraticCurveTo(cx + s * 11, headY - 15, cx + s * 5, headY - 11); }
    x.stroke();
  });
  if (pose === 0) { x.lineWidth = 4; x.beginPath(); x.arc(cx, headY + 12, 9, 0.2, Math.PI - 0.2); x.stroke(); }
  if (pose === 1) { x.fillStyle = '#7a1a1a'; x.beginPath(); x.ellipse(cx, headY + 17, 10, 9, 0, 0, 7); x.fill(); x.lineWidth = 3; x.stroke(); }
  if (pose === 2) { x.fillStyle = '#3a0d0d'; x.beginPath(); x.ellipse(cx, headY + 18, 6, 8, 0, 0, 7); x.fill(); }
  // detalhe da camisa (faixa ou número)
  if (v % 3 === 0) { x.fillStyle = 'rgba(255,255,255,0.85)'; x.fillRect(cx - 30, 122, 60, 8); }
  if (v % 3 === 1) { x.fillStyle = 'rgba(0,0,0,0.25)'; x.fillRect(cx - 4, 92, 8, CH - 92); }
}

function flagCanvas(name) {
  const c = document.createElement('canvas'); c.width = 128; c.height = 84; const x = c.getContext('2d');
  const stripesH = (cols) => cols.forEach((col, i) => { x.fillStyle = col; x.fillRect(0, (i * 84) / cols.length, 128, 84 / cols.length + 1); });
  const stripesV = (cols) => cols.forEach((col, i) => { x.fillStyle = col; x.fillRect((i * 128) / cols.length, 0, 128 / cols.length + 1, 84); });
  if (name === 'austria') stripesH(['#d91e26', '#ffffff', '#d91e26']);
  else if (name === 'brasil') { x.fillStyle = '#199e49'; x.fillRect(0, 0, 128, 84); x.fillStyle = '#ffdf00'; x.beginPath(); x.moveTo(64, 8); x.lineTo(120, 42); x.lineTo(64, 76); x.lineTo(8, 42); x.fill(); x.fillStyle = '#1b4fb8'; x.beginPath(); x.arc(64, 42, 19, 0, 7); x.fill(); }
  else if (name === 'tifosi') stripesV(['#199e49', '#ffffff', '#d91e26']);
  else if (name === 'usa') { for (let i = 0; i < 7; i++) { x.fillStyle = i % 2 ? '#ffffff' : '#d91e26'; x.fillRect(0, i * 12, 128, 12); } x.fillStyle = '#1b3a8c'; x.fillRect(0, 0, 54, 42); }
  else stripesH(['#d91e26', '#ffffff']);
  x.strokeStyle = INK; x.lineWidth = 6; x.strokeRect(0, 0, 128, 84);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

export function buildCrowd2D({ rows, spacing = 0.6, size = 0.9, seed = 11 } = {}) {
  let s = seed; const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  const group = new THREE.Group();
  const fans = [];
  rows.forEach((r) => {
    for (let z = r.z0; z <= r.z1; z += spacing) {
      if (rnd() < 0.06) continue; // cadeiras vazias
      fans.push({ x: r.x + (rnd() - 0.5) * 0.15, y: r.y, z: z + (rnd() - 0.5) * spacing * 0.35, v: Math.floor(rnd() * NV), ph: rnd() * 6.28, sc: size * (0.9 + rnd() * 0.2), cheerer: rnd() < 0.35, flag: rnd() < 0.09 });
    }
  });
  const n = fans.length;
  const pos = new Float32Array(n * 12), uv = new Float32Array(n * 8), idx = [];
  for (let i = 0; i < n; i++) { const b = i * 4; idx.push(b, b + 1, b + 2, b, b + 2, b + 3); }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  const nrm = new Float32Array(n * 12); for (let i = 0; i < n * 4; i++) nrm[i * 3] = 1; // todos de frente para a pista (+x)
  geo.setAttribute('normal', new THREE.BufferAttribute(nrm, 3));
  geo.setIndex(idx);
  const atlasCanvas = document.createElement('canvas'); atlasCanvas.width = CW * NV; atlasCanvas.height = CH * NP;
  const atlas = new THREE.CanvasTexture(atlasCanvas); atlas.colorSpace = THREE.SRGBColorSpace; atlas.anisotropy = 4;
  const mat = new THREE.MeshStandardMaterial({ map: atlas, alphaTest: 0.5, side: THREE.DoubleSide, roughness: 1, metalness: 0, emissive: 0xffffff, emissiveMap: atlas, emissiveIntensity: 0.28 });
  const mesh = new THREE.Mesh(geo, mat); mesh.frustumCulled = false; group.add(mesh);

  // bandeiras (pau + pano)
  const flagMat = new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: 0.9, emissive: 0xffffff, emissiveIntensity: 0.22 });
  const flags = fans.filter((f) => f.flag).map((f) => {
    const fg = new THREE.Group();
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.95, 5), new THREE.MeshStandardMaterial({ color: 0x2a2a2a }));
    pole.position.y = 0.48; fg.add(pole);
    const cloth = new THREE.Mesh(new THREE.PlaneGeometry(0.62, 0.40, 6, 1), flagMat);
    cloth.position.set(0, 0.78, 0.33); cloth.rotation.y = Math.PI / 2; fg.add(cloth);
    fg.position.set(f.x + 0.05, f.y + f.sc * 0.55, f.z + 0.18);
    fg.userData = { f, cloth, base: cloth.geometry.attributes.position.array.slice() };
    group.add(fg); return fg;
  });

  const cache = {};
  function setPalette(p) {
    const key = Array.isArray(p) ? p.join() : p;
    if (cache.key === key) return; cache.key = key;
    const pal = Array.isArray(p) ? p : (CROWD_PALETTES[p] || CROWD_PALETTES.austria);
    const x = atlasCanvas.getContext('2d'); x.clearRect(0, 0, atlasCanvas.width, atlasCanvas.height);
    for (let v = 0; v < NV; v++) for (let pose = 0; pose < NP; pose++) {
      x.save(); x.translate(0, pose * CH);
      const shirt = pal[v % pal.length];
      const cap = (p === 'tifosi' && v % 3 === 0) ? '#d91e26' : (v % 6 === 4 ? pal[(v + 2) % pal.length] : null);
      drawFan(x, v * CW, v, pose, shirt, cap);
      x.restore();
    }
    atlas.needsUpdate = true;
    if (!Array.isArray(p)) { flagMat.map = flagCanvas(p); flagMat.emissiveMap = flagMat.map; flagMat.needsUpdate = true; }
  }

  function update(t = 0, mode = 'calm') {
    for (let i = 0; i < n; i++) {
      const f = fans[i];
      let pose = 0;
      if (mode === 'boo') pose = (Math.sin(t * 2 + f.ph) > -0.6) ? 2 : 1;
      else if (mode === 'cheer') pose = Math.sin(t * 5 + f.ph) > -0.2 ? 1 : 0;
      else pose = f.cheerer && Math.sin(t * 1.3 + f.ph) > 0.55 ? 1 : 0;
      const bob = mode === 'calm' ? 0 : Math.abs(Math.sin(t * (mode === 'boo' ? 7 : 9) + f.ph)) * 0.09;
      const w = f.sc * (CW / CH) * 0.5, h = f.sc;
      const y0 = f.y - 0.12 + bob, y1 = y0 + h;
      const b = i * 12;
      // quad no plano z-y, de frente para +x (pista)
      pos.set([f.x, y0, f.z + w, f.x, y0, f.z - w, f.x, y1, f.z - w, f.x, y1, f.z + w], b);
      const u0 = (f.v * CW) / (CW * NV), u1 = ((f.v + 1) * CW) / (CW * NV);
      const v1 = 1 - (pose * CH) / (CH * NP), v0 = 1 - ((pose + 1) * CH) / (CH * NP);
      uv.set([u0, v0, u1, v0, u1, v1, u0, v1], i * 8);
    }
    geo.attributes.position.needsUpdate = true; geo.attributes.uv.needsUpdate = true;
    geo.computeBoundingSphere();
    flags.forEach((fg, k) => {
      const a = fg.userData.cloth.geometry.attributes.position, base = fg.userData.base;
      for (let j = 0; j < a.count; j++) {
        const px = base[j * 3];
        a.array[j * 3 + 2] = base[j * 3 + 2] + Math.sin(t * 8 + px * 9 + k) * 0.05 * (px + 0.31);
      }
      a.needsUpdate = true;
      fg.rotation.x = Math.sin(t * (mode === 'calm' ? 2 : 5) + k) * (mode === 'calm' ? 0.12 : 0.35);
    });
  }
  setPalette('austria'); update(0);
  return { group, setPalette, update, fans };
}
