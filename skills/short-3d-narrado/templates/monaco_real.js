// monaco_real.js — Mônaco de VERDADE para as cenas 3D (circuito de rua).
// Dados (gerados por prep_monaco.py do projeto senna-loop-monaco-1988, copiar a pasta assets/ inteira):
//   Monaco.csv (linha central real, GeoJSON bacinger/f1-circuits), monaco_meta.json (curvas, túnel, perfil de altitude),
//   terrain.bin (relevo EU-DEM 25 m + máscara da costa do OSM, pista aplainada), ground.jpg (chão pintado 1 m/px: ruas, calçadas, parques),
//   buildings.json (prédios reais do OpenStreetMap assentados no relevo), monaco_osm.json (cais, parques), dem_largo.json (montanhas em volta).
// uso:
//   import { buildMonacoReal } from '/__skill__/monaco_real.js';
//   const M = await buildMonacoReal(THREE, { stage });  scene.add(M.group);
//   M.T = pista (real_track com relevo): M.T.pos(s, lat) -> [x, z, yaw], M.T.y(s), M.S.portier (s da curva, já na escala de T)
//   M.ground(x, z) = altura do chão; M.update(t) anima o mar; M.inTunnel(s)
// Coordenadas: x = leste, z = -norte (padrão do real_track com flipY).
import { buildRealTrack } from './real_track.js';

export async function buildMonacoReal(THREE, opts = {}) {
  const base = opts.base || 'assets/';
  const J = async (f) => (await fetch(base + f)).json();
  const [meta, BLD, OSM, DL] = await Promise.all([J('monaco_meta.json'), J('buildings.json'), J('monaco_osm.json'), J('dem_largo.json')]);
  const csv = await (await fetch(base + 'Monaco.csv')).text();
  const TB = new Float32Array(await (await fetch(base + 'terrain.bin')).arrayBuffer());
  let seed = opts.seed || 19; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const group = new THREE.Group();
  const canvasTex = (w, h, draw, srgb = true) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; };

  // ------------------------------------------------------------ pista com relevo
  const pts = csv.split(/\r?\n/).filter((l) => l && l[0] !== '#').map((l) => l.split(',').map(Number));
  let L0 = 0; for (let i = 0; i < pts.length; i++) { const a = pts[i], b = pts[(i + 1) % pts.length]; L0 += Math.hypot(b[0] - a[0], b[1] - a[1]); }
  const K = meta.L / L0; // s da pista (T) -> s do meta
  const prof = (sm) => { const L = meta.L; sm = ((sm % L) + L) % L; const f = sm / meta.profStep, i = Math.floor(f), k = f - i, P = meta.profile; return P[i % P.length] + (P[(i + 1) % P.length] - P[i % P.length]) * k; };
  const T = buildRealTrack(THREE, csv, { dress: false, noGrass: true, noGravel: true, heightAt: (s) => prof(s * K), roadColor: 0xe6e6e6 });
  group.add(T.group);
  const S = {}; for (const [k, v] of Object.entries(meta.S)) S[k] = v / K;
  const inTunnel = (s) => { const L = T.length; s = ((s % L) + L) % L; return s >= S.tunel_in && s <= S.tunel_out; };
  const N = T.N, X = T.X, Z = T.Z, NX = T.NX, NZ = T.NZ, WL = T.WL, WR = T.WR, YE = T.YE, W = (i) => ((i % N) + N) % N;
  const sOf = (i) => (i / N) * T.length;

  // ------------------------------------------------------------ terreno (grade de 5 m) + chão pintado
  const TR = meta.terrain, nx = TR.nx, nn = TR.nn;
  const ground = (x, z) => {
    const n = -z; const fi = (x - TR.X0) / TR.ST, fj = (n - TR.N0) / TR.ST;
    if (fi < 0 || fj < 0 || fi >= nx - 1 || fj >= nn - 1) return 0;
    const i = Math.floor(fi), j = Math.floor(fj), a = fi - i, b = fj - j;
    const h = (ii, jj) => TB[jj * nx + ii];
    return (h(i, j) * (1 - a) + h(i + 1, j) * a) * (1 - b) + (h(i, j + 1) * (1 - a) + h(i + 1, j + 1) * a) * b;
  };
  {
    const pos = new Float32Array(nx * nn * 3), uv = new Float32Array(nx * nn * 2), idx = new Uint32Array((nx - 1) * (nn - 1) * 6);
    for (let j = 0; j < nn; j++) for (let i = 0; i < nx; i++) { const k = j * nx + i, x = TR.X0 + i * TR.ST, n = TR.N0 + j * TR.ST;
      pos.set([x, TB[k], -n], k * 3); uv.set([(x - TR.X0) / (TR.X1 - TR.X0), (n - TR.N0) / (TR.N1 - TR.N0)], k * 2); }
    let q = 0; for (let j = 0; j < nn - 1; j++) for (let i = 0; i < nx - 1; i++) { const a = j * nx + i, b = a + 1, c = a + nx, d = c + 1; idx.set([a, b, c, b, d, c], q); q += 6; }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setIndex(new THREE.BufferAttribute(idx, 1)); g.computeVertexNormals();
    const gt = new THREE.TextureLoader().load(base + 'ground.jpg'); gt.colorSpace = THREE.SRGBColorSpace; gt.anisotropy = 16;
    // detalhe fino por cima do chão de 1 m/px (grão de pedra/asfalto)
    const det = canvasTex(256, 256, (x, w, h) => { x.fillStyle = '#808080'; x.fillRect(0, 0, w, h); for (let i = 0; i < 9000; i++) { const v = 100 + rnd() * 60; x.fillStyle = `rgb(${v},${v},${v})`; x.fillRect(rnd() * w, rnd() * h, 1.5, 1.5); } }, false);
    det.repeat.set(TR.X1 - TR.X0, TR.N1 - TR.N0).multiplyScalar(0.25);
    const m = new THREE.MeshStandardMaterial({ map: gt, color: 0x8f8a80, roughness: 0.95, envMapIntensity: 0.5, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 });
    m.onBeforeCompile = (sh) => { sh.uniforms.detMap = { value: det }; sh.uniforms.detRep = { value: det.repeat.x / (TR.X1 - TR.X0) * (TR.X1 - TR.X0) };
      sh.fragmentShader = 'uniform sampler2D detMap; uniform float detRep;\n' + sh.fragmentShader.replace('#include <map_fragment>', '#include <map_fragment>\n diffuseColor.rgb *= 0.75 + 0.5 * texture2D(detMap, vMapUv * detRep).r;'); };
    const mesh = new THREE.Mesh(g, m); mesh.receiveShadow = true; group.add(mesh);
  }
  // montanhas em volta (Tête de Chien, Mont Agel, Cap Martin, Beausoleil) — relevo grosso
  {
    const nxL = DL.nx, nnL = DL.nz, pos = new Float32Array(nxL * nnL * 3), col = new Float32Array(nxL * nnL * 3), idx = [];
    const c = new THREE.Color();
    for (let j = 0; j < nnL; j++) for (let i = 0; i < nxL; i++) { const k = j * nxL + i, x = DL.x0 + (DL.x1 - DL.x0) * i / (nxL - 1), n = DL.n0 + (DL.n1 - DL.n0) * j / (nnL - 1);
      let h = DL.h[k]; h = h <= 0.5 ? -45 : h; const inCore = x > TR.X0 + 60 && x < TR.X1 - 60 && n > TR.N0 + 60 && n < TR.N1 - 60; if (inCore) h = -80;
      pos.set([x, h, -n], k * 3);
      const r = rnd() * 0.06; if (h < 0) c.setRGB(0.1, 0.3, 0.45); else if (h < 250) c.setRGB(0.52 + r, 0.5 + r, 0.4 + r); else if (h < 600) c.setRGB(0.36 + r, 0.42 + r, 0.27); else c.setRGB(0.56 + r, 0.55 + r, 0.5 + r);
      col.set([c.r, c.g, c.b], k * 3); }
    for (let j = 0; j < nnL - 1; j++) for (let i = 0; i < nxL - 1; i++) { const a = j * nxL + i, b = a + 1, cc = a + nxL, d = cc + 1; idx.push(a, b, cc, b, d, cc); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.setIndex(idx); g.computeVertexNormals();
    const villages = canvasTex(512, 512, (x, w, h) => { x.fillStyle = '#ffffff'; x.fillRect(0, 0, w, h); for (let i = 0; i < 2600; i++) { x.fillStyle = rnd() < 0.5 ? '#efe4d2' : (rnd() < 0.5 ? '#c9a184' : '#5c7040'); x.fillRect(rnd() * w, rnd() * h, 2 + rnd() * 3, 2 + rnd() * 3); } });
    const uv = new Float32Array(nxL * nnL * 2); for (let k = 0; k < nxL * nnL; k++) uv.set([pos[k * 3] / 400, pos[k * 3 + 2] / 400], k * 2); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, map: villages, roughness: 1, flatShading: false })); m.receiveShadow = false; group.add(m);
  }
  // mar com ondas (normal map rolando)
  const waterN = canvasTex(512, 512, (x, w, h) => {
    const H = new Float32Array(w * h); for (let o = 0; o < 5; o++) { const f = 2 ** (o + 1), a = 1 / (o + 1.5); for (let k = 0; k < 6; k++) { const kx = (rnd() - 0.5) * f, ky = (rnd() - 0.5) * f, ph = rnd() * 6.28; for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) H[j * w + i] += a * Math.sin((Math.round(kx) * i / w + Math.round(ky) * j / h) * 6.283 + ph); } }
    const img = x.createImageData(w, h); for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const dx = H[j * w + (i + 1) % w] - H[j * w + (i - 1 + w) % w], dy = H[((j + 1) % h) * w + i] - H[((j - 1 + h) % h) * w + i]; const nx_ = -dx * 2, ny_ = -dy * 2, l = Math.hypot(nx_, ny_, 1); const p = (j * w + i) * 4; img.data[p] = (nx_ / l * 0.5 + 0.5) * 255; img.data[p + 1] = (ny_ / l * 0.5 + 0.5) * 255; img.data[p + 2] = (1 / l * 0.5 + 0.5) * 255; img.data[p + 3] = 255; }
    x.putImageData(img, 0, 0); }, false);
  waterN.repeat.set(900, 900);
  const sea = new THREE.Mesh(new THREE.PlaneGeometry(40000, 40000), new THREE.MeshStandardMaterial({ color: 0x15557e, roughness: 0.06, metalness: 0.15, normalMap: waterN, normalScale: new THREE.Vector2(0.45, 0.45), envMapIntensity: 1.25 }));
  sea.rotation.x = -Math.PI / 2; sea.position.y = 0.0; sea.receiveShadow = true; group.add(sea);

  // ------------------------------------------------------------ prédios reais (OSM) com fachadas mediterrâneas
  const FAC = [
    // 0 clássico monegasco: janelas com venezianas verdes, cornija em cada andar
    canvasTex(512, 512, (x, w, h) => { x.fillStyle = '#ffffff'; x.fillRect(0, 0, w, h);
      for (let f = 0; f < 4; f++) { const y0 = f * 128; x.fillStyle = 'rgba(0,0,0,0.10)'; x.fillRect(0, y0 + 118, w, 10); x.fillStyle = 'rgba(255,255,255,0.6)'; x.fillRect(0, y0 + 114, w, 4);
        for (let c = 0; c < 4; c++) { const x0 = c * 128 + 40; x.fillStyle = '#2b3442'; x.fillRect(x0, y0 + 24, 48, 76); x.fillStyle = 'rgba(160,190,220,0.35)'; x.fillRect(x0 + 4, y0 + 28, 18, 30);
          x.fillStyle = '#3d6b4c'; x.fillRect(x0 - 22, y0 + 22, 20, 80); x.fillRect(x0 + 50, y0 + 22, 20, 80); x.fillStyle = 'rgba(0,0,0,0.25)'; for (let k = 0; k < 10; k++) { x.fillRect(x0 - 22, y0 + 26 + k * 8, 20, 2); x.fillRect(x0 + 50, y0 + 26 + k * 8, 20, 2); }
          x.fillStyle = '#f7f3ea'; x.fillRect(x0 - 6, y0 + 100, 60, 7); x.fillRect(x0 - 4, y0 + 16, 56, 8); } } }),
    // 1 belle époque: janelas altas em arco, sacadas de ferro, juntas de pedra
    canvasTex(512, 512, (x, w, h) => { x.fillStyle = '#ffffff'; x.fillRect(0, 0, w, h); x.fillStyle = 'rgba(0,0,0,0.05)'; for (let r = 0; r < 32; r++) x.fillRect(0, r * 16, w, 1);
      for (let f = 0; f < 4; f++) { const y0 = f * 128; x.fillStyle = 'rgba(0,0,0,0.13)'; x.fillRect(0, y0 + 120, w, 8);
        for (let c = 0; c < 4; c++) { const x0 = c * 128 + 34; x.fillStyle = '#28303c'; x.beginPath(); x.moveTo(x0, y0 + 108); x.lineTo(x0, y0 + 38); x.arc(x0 + 30, y0 + 38, 30, Math.PI, 0); x.lineTo(x0 + 60, y0 + 108); x.closePath(); x.fill();
          x.fillStyle = 'rgba(170,200,230,0.3)'; x.fillRect(x0 + 6, y0 + 30, 20, 40);
          x.fillStyle = '#f5efe2'; x.fillRect(x0 - 8, y0 + 106, 76, 6); x.strokeStyle = '#1d1f24'; x.lineWidth = 3; x.strokeRect(x0 - 8, y0 + 86, 76, 20); for (let k = 0; k < 9; k++) { x.beginPath(); x.moveTo(x0 - 8 + k * 9.5, y0 + 86); x.lineTo(x0 - 8 + k * 9.5, y0 + 106); x.stroke(); } } } }),
    // 2 moderno (anos 70/80): faixas de sacada branca + vidro escuro
    canvasTex(512, 512, (x, w, h) => { x.fillStyle = '#ffffff'; x.fillRect(0, 0, w, h);
      for (let f = 0; f < 4; f++) { const y0 = f * 128; x.fillStyle = '#5d6f84'; x.fillRect(0, y0 + 14, w, 84); x.fillStyle = 'rgba(200,225,245,0.45)'; for (let c = 0; c < 8; c++) x.fillRect(c * 64 + 4, y0 + 18, 26, 40);
        x.fillStyle = 'rgba(235,235,230,0.95)'; for (let c = 0; c < 8; c++) x.fillRect(c * 64, y0 + 14, 6, 84);
        x.fillStyle = '#fbfaf7'; x.fillRect(0, y0 + 96, w, 26); x.fillStyle = 'rgba(0,0,0,0.18)'; x.fillRect(0, y0 + 122, w, 6); x.fillStyle = 'rgba(180,210,230,0.55)'; x.fillRect(0, y0 + 98, w, 10); } }),
  ];
  const SHOP = canvasTex(512, 128, (x, w, h) => { x.fillStyle = '#efe8dc'; x.fillRect(0, 0, w, h);
    const aw = ['#b8222b', '#1f5c3a', '#1b3d7a', '#c79a2a'];
    for (let c = 0; c < 4; c++) { const x0 = c * 128 + 10; x.fillStyle = '#1c232c'; x.fillRect(x0, 40, 108, 88); x.fillStyle = 'rgba(200,170,110,0.45)'; x.fillRect(x0 + 6, 52, 96, 50);
      x.fillStyle = aw[c % 4]; x.fillRect(x0 - 4, 18, 116, 22); x.fillStyle = 'rgba(255,255,255,0.8)'; for (let k = 0; k < 6; k++) x.fillRect(x0 - 4 + k * 20, 18, 9, 22); x.fillStyle = 'rgba(0,0,0,0.25)'; x.fillRect(x0 - 4, 40, 116, 4); } });
  const PAL = ['#f0d2a8', '#eeb48f', '#f2dc98', '#e7c6a8', '#f7f2ea', '#e39f80', '#efc983', '#d9c9b0', '#f6d6bd', '#e2b597'];
  const MODPAL = ['#f4f2ee', '#e9e6df', '#f0e9dc', '#ddd8cf'];
  const geoBuf = () => ({ p: [], n: [], u: [], c: [] });
  const WB = [geoBuf(), geoBuf(), geoBuf()], PL = geoBuf(), RF = geoBuf();
  const col = new THREE.Color();
  const quad = (B, a, b, y0, y1, u0, u1, v0, v1, c) => {
    const dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz) || 1, nx_ = dz / l, nz_ = -dx / l;
    const P = [[a[0], y0, a[1]], [b[0], y0, b[1]], [b[0], y1, b[1]], [a[0], y0, a[1]], [b[0], y1, b[1]], [a[0], y1, a[1]]];
    const U = [[u0, v0], [u1, v0], [u1, v1], [u0, v0], [u1, v1], [u0, v1]];
    for (const k of [0, 2, 1, 3, 5, 4]) { B.p.push(...P[k]); B.n.push(nx_, 0, nz_); B.u.push(...U[k]); B.c.push(c.r, c.g, c.b); }
  };
  for (const b of BLD) {
    const [flat, yb, y0, h, style, ci] = b; let ring = []; for (let k = 0; k < flat.length; k += 2) ring.push([flat[k], -flat[k + 1]]);
    let ar = 0; for (let k = 0; k < ring.length; k++) { const p = ring[k], q = ring[(k + 1) % ring.length]; ar += p[0] * q[1] - q[0] * p[1]; }
    if (ar < 0) ring.reverse(); // sentido para as normais apontarem para fora
    const yt = y0 + h, yp = h > 7 ? y0 + 4.4 : yt;
    col.set(style === 2 ? MODPAL[ci % 4] : PAL[ci]);
    let per = 0;
    for (let k = 0; k < ring.length; k++) { const a = ring[k], c2 = ring[(k + 1) % ring.length], l = Math.hypot(c2[0] - a[0], c2[1] - a[1]);
      const u0 = per / 14, u1 = (per + l) / 14; per += l;
      if (yp > y0 + 0.1 && yp < yt) quad(PL, a, c2, yb, yp, u0 * 2, u1 * 2, 0, (yp - yb) / 4.4 * 0.999, col);
      const wb = yp > y0 + 0.1 && yp < yt ? yp : yb; quad(WB[style], a, c2, wb, yt, u0, u1, (wb - y0) / 12.8, (yt - y0) / 12.8, col); }
    // telhado: terracota nos clássicos, cinza claro nos modernos/planos
    const rc = style === 2 || rnd() < 0.45 ? new THREE.Color().setHSL(0.08, 0.06, 0.62 + rnd() * 0.1) : new THREE.Color().setHSL(0.04 + rnd() * 0.02, 0.45, 0.42 + rnd() * 0.08);
    const tri = THREE.ShapeUtils.triangulateShape(ring.map((p) => new THREE.Vector2(p[0], p[1])), []);
    for (const t0 of tri) { const [i0, i1, i2] = t0; const cr = (ring[i1][0] - ring[i0][0]) * (ring[i2][1] - ring[i0][1]) - (ring[i2][0] - ring[i0][0]) * (ring[i1][1] - ring[i0][1]); const t = cr > 0 ? [i0, i2, i1] : [i0, i1, i2]; for (const k of t) { RF.p.push(ring[k][0], yt, ring[k][1]); RF.n.push(0, 1, 0); RF.u.push(0, 0); RF.c.push(rc.r, rc.g, rc.b); } }
  }
  const mkMesh = (B, mat) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(B.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(B.n, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(B.u, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(B.c, 3)); const m = new THREE.Mesh(g, mat); m.castShadow = true; m.receiveShadow = true; group.add(m); return m; };
  WB.forEach((B, k) => mkMesh(B, new THREE.MeshStandardMaterial({ map: FAC[k], vertexColors: true, roughness: k === 2 ? 0.45 : 0.82, metalness: k === 2 ? 0.08 : 0 })));
  mkMesh(PL, new THREE.MeshStandardMaterial({ map: SHOP, roughness: 0.6 }));
  mkMesh(RF, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9 }));

  // ------------------------------------------------------------ guard-rail duplo, calçada e muro do túnel ao longo da pista
  const sideW = (i, sg) => (sg > 0 ? WL[i] : WR[i]);
  const ARM = 1.45; // distância do guard-rail à borda do asfalto (deixa espaço para as zebras)
  function strip(lat0, lat1, y0, y1, mat, mask = null, vScale = 4, vertical = false) {
    const pos = [], uv = [], ind = []; let vi = 0, prev = false;
    for (let i = 0; i <= N; i++) { const ii = W(i); const on = !mask || mask(ii);
      if (!on) { prev = false; continue; }
      const a = lat0(ii), b = vertical ? a : lat1(ii);
      pos.push(X[ii] + NX[ii] * a, YE[ii] + y0, Z[ii] + NZ[ii] * a, X[ii] + NX[ii] * b, YE[ii] + y1, Z[ii] + NZ[ii] * b);
      uv.push((i * 2) / vScale, 0, (i * 2) / vScale, 1);
      if (prev) { const p = (vi - 1) * 2, q = vi * 2; ind.push(p, p + 1, q, p + 1, q + 1, q); }
      vi++; prev = true; }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(ind); g.computeVertexNormals();
    const m = new THREE.Mesh(g, mat); m.castShadow = true; m.receiveShadow = true; group.add(m); return m;
  }
  const tunI = (i) => inTunnel(sOf(i)), notTun = (i) => !inTunnel(sOf(i));
  const railTex = canvasTex(256, 64, (x, w, h) => { const g = x.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#f2f4f7'); g.addColorStop(0.3, '#b9c0c9'); g.addColorStop(0.5, '#eef1f4'); g.addColorStop(0.75, '#9aa2ad'); g.addColorStop(1, '#dfe3e8'); x.fillStyle = g; x.fillRect(0, 0, w, h); x.fillStyle = 'rgba(60,64,70,0.5)'; for (let k = 0; k < 4; k++) x.fillRect(k * 64 + 30, 26, 6, 12); });
  const railMat = new THREE.MeshStandardMaterial({ map: railTex, roughness: 0.32, metalness: 0.75, side: THREE.DoubleSide });
  const walkMat = new THREE.MeshStandardMaterial({ color: 0xcfc8bb, roughness: 0.9, side: THREE.DoubleSide });
  const curbMat = new THREE.MeshStandardMaterial({ color: 0xa9a49b, roughness: 0.85, side: THREE.DoubleSide });
  const gutMat = new THREE.MeshStandardMaterial({ color: 0x8d8f93, roughness: 0.9, side: THREE.DoubleSide });
  [1, -1].forEach((sg) => {
    const L = (d) => (i) => sg * (sideW(i, sg) + d);
    strip(L(0.02), L(ARM + 0.1), 0.0, 0.0, gutMat, null, 4).position.y = 0.004;      // faixa de concreto entre o asfalto e o guard-rail
    strip(L(ARM), null, 0.42, 0.74, railMat, null, 8, true);                           // lâmina de baixo
    strip(L(ARM), null, 0.84, 1.16, railMat, null, 8, true);                           // lâmina de cima
    strip(L(ARM + 0.15), L(4.8), 0.16, 0.16, walkMat, notTun, 4);                      // calçada
    strip(L(4.8), null, -0.6, 0.16, curbMat, notTun, 4, true);                         // meio-fio externo
    strip(L(ARM + 0.1), null, -0.1, 0.16, curbMat, notTun, 4, true);
  });
  // postes do guard-rail
  { const nP = Math.floor(N); const geo = new THREE.BoxGeometry(0.1, 1.25, 0.12); const posts = new THREE.InstancedMesh(geo, new THREE.MeshStandardMaterial({ color: 0x6a707a, roughness: 0.5, metalness: 0.5 }), nP * 2); const d = new THREE.Object3D(); let n = 0;
    for (let i = 0; i < N; i += 1) for (const sg of [1, -1]) { const l = sg * (sideW(i, sg) + ARM + 0.08); d.position.set(X[i] + NX[i] * l, YE[i] + 0.6, Z[i] + NZ[i] * l); d.rotation.set(0, Math.atan2(NX[i], NZ[i]), 0); d.updateMatrix(); posts.setMatrixAt(n++, d.matrix); }
    posts.count = n; posts.castShadow = true; group.add(posts); }
  // faixas de publicidade genéricas no guard-rail (sem marcas reais)
  { const ads = [['ALÉM DO GRID', '#0d1528', '#ffffff', '#e10600'], ['GRAND PRIX', '#e10600', '#ffffff', '#ffd60a'], ['MONTE-CARLO', '#13361f', '#f4e7c5', '#c9a43a'], ['1988', '#ffffff', '#111111', '#e10600'], ['RIVIERA', '#123c7a', '#ffffff', '#ffd60a']];
    const mats = ads.map(([t, bg, fg, ac]) => new THREE.MeshStandardMaterial({ map: canvasTex(1024, 128, (x, w, h) => { x.fillStyle = bg; x.fillRect(0, 0, w, h); x.fillStyle = ac; x.fillRect(0, h - 14, w, 14); x.fillStyle = fg; x.font = '900 86px "Segoe UI", Arial'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(t, w / 4, h / 2 - 4); x.fillText(t, w * 3 / 4, h / 2 - 4); }), roughness: 0.6, side: THREE.DoubleSide }));
    for (let i = 0, k = 0; i < N; i += 37, k++) { if (tunI(i)) continue; const sg = k % 3 === 0 ? 1 : -1; const len = 16; const a = i, b = W(i + 8);
      const l = sg * (sideW(a, sg) + ARM - 0.03); const p0 = [X[a] + NX[a] * l, Z[a] + NZ[a] * l], p1 = [X[b] + NX[b] * l, Z[b] + NZ[b] * l]; const ln = Math.hypot(p1[0] - p0[0], p1[1] - p0[1]);
      const m = new THREE.Mesh(new THREE.PlaneGeometry(ln, 0.72), mats[k % mats.length]); m.position.set((p0[0] + p1[0]) / 2, (YE[a] + YE[b]) / 2 + 0.79, (p0[1] + p1[1]) / 2); m.rotation.y = Math.atan2(-(p1[1] - p0[1]), p1[0] - p0[0]); group.add(m); void len; } }
  // alambrado alto (catch fence) no porto e na reta
  { const fenceT = canvasTex(128, 128, (x, w, h) => { x.clearRect(0, 0, w, h); x.strokeStyle = 'rgba(200,205,212,0.95)'; x.lineWidth = 2; for (let k = -w; k < w * 2; k += 16) { x.beginPath(); x.moveTo(k, 0); x.lineTo(k + h, h); x.stroke(); x.beginPath(); x.moveTo(k + h, 0); x.lineTo(k, h); x.stroke(); } });
    const fm = new THREE.MeshStandardMaterial({ map: fenceT, transparent: true, alphaTest: 0.3, side: THREE.DoubleSide, roughness: 0.4, metalness: 0.6 }); fenceT.repeat.set(1, 1);
    const harbourStretch = (i) => { const s = sOf(i); return s > S.tabac - 40 || s < S.sainte_devote - 40; };
    strip((i) => -(WR[i] + ARM + 0.05), null, 1.16, 3.6, fm, harbourStretch, 2.4, true); }

  // ------------------------------------------------------------ túnel (sob o hotel): paredes, teto, luminárias
  {
    const wallT = canvasTex(256, 256, (x, w, h) => { x.fillStyle = '#d9d2c2'; x.fillRect(0, 0, w, h); x.fillStyle = '#5c5a56'; x.fillRect(0, h * 0.78, w, h * 0.22); x.fillStyle = 'rgba(0,0,0,0.08)'; for (let k = 0; k < 8; k++) x.fillRect(k * 32, 0, 2, h * 0.78); x.fillStyle = '#e8c400'; x.fillRect(0, h * 0.76, w, 5); });
    const wallM = new THREE.MeshStandardMaterial({ map: wallT, roughness: 0.8, side: THREE.DoubleSide }), ceilM = new THREE.MeshStandardMaterial({ color: 0x3b3a38, roughness: 0.9, side: THREE.DoubleSide });
    const TWD = ARM + 0.35;
    [1, -1].forEach((sg) => strip((i) => sg * (sideW(i, sg) + TWD), null, -0.2, 5.8, wallM, tunI, 8, true));
    strip((i) => WL[i] + TWD, (i) => -(WR[i] + TWD), 5.8, 5.8, ceilM, tunI, 8);
    // laje grossa por cima do teto (fecha o vão até o terreno do hotel)
    strip((i) => WL[i] + TWD + 0.6, (i) => -(WR[i] + TWD + 0.6), 8.6, 8.6, new THREE.MeshStandardMaterial({ color: 0xbdb5a6, roughness: 0.9, side: THREE.DoubleSide }), tunI, 8);
    [1, -1].forEach((sg) => strip((i) => sg * (sideW(i, sg) + TWD + 0.6), null, 5.6, 8.7, new THREE.MeshStandardMaterial({ color: 0xd8cfbd, roughness: 0.85, side: THREE.DoubleSide }), tunI, 8, true));
    const lamps = new THREE.InstancedMesh(new THREE.BoxGeometry(1.4, 0.08, 0.35), new THREE.MeshBasicMaterial({ color: 0xffe2b0, toneMapped: false }), 800); const d = new THREE.Object3D(); let n = 0;
    for (let i = 0; i < N; i += 2) { if (!tunI(i)) continue; for (const sg of [1, -1]) { const l = sg * (sideW(i, sg) - 0.5); d.position.set(X[i] + NX[i] * l, YE[i] + 5.74, Z[i] + NZ[i] * l); d.rotation.set(0, Math.atan2(T.NX[i], T.NZ[i]) + Math.PI / 2, 0); d.updateMatrix(); if (n < 800) lamps.setMatrixAt(n++, d.matrix); } }
    lamps.count = n; group.add(lamps);
    // portais: fachada acima da boca do túnel nas duas pontas
    [S.tunel_in, S.tunel_out].forEach((s0) => { const [x, z, yaw] = T.pos(s0, 0); const w_ = WL[0] + WR[0] + 2 * TWD + 3; const m = new THREE.Mesh(new THREE.BoxGeometry(w_, 4.2, 1.2), new THREE.MeshStandardMaterial({ color: 0xe2d9c6, roughness: 0.8 })); m.position.set(x, T.y(s0) + 7.6, z); m.rotation.y = yaw; m.castShadow = true; group.add(m); });
  }

  // ------------------------------------------------------------ porto: píeres + iates (anos 80: menores, muitos veleiros)
  const inWater = (x, z) => ground(x, z) < -2.5;
  const yachtsAt = [];
  {
    const pierM = new THREE.MeshStandardMaterial({ color: 0xb9ada0, roughness: 0.85 });
    for (const pr of OSM.piers) { if (pr.area) continue; const P = pr.p.map(([x, n]) => [x, -n]);
      for (let k = 0; k < P.length - 1; k++) { const a = P[k], b = P[k + 1], l = Math.hypot(b[0] - a[0], b[1] - a[1]); if (l < 0.5) continue;
        const m = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.5, l + 0.4), pierM); m.position.set((a[0] + b[0]) / 2, 0.45, (a[1] + b[1]) / 2); m.rotation.y = Math.atan2(b[0] - a[0], b[1] - a[1]); m.receiveShadow = true; group.add(m);
        const ux = (b[0] - a[0]) / l, uz = (b[1] - a[1]) / l;
        for (let d = 4; d < l - 3; d += 6.5 + rnd() * 2) for (const sg of [1, -1]) { const Ly = 9 + rnd() * rnd() * 30; const off = 1.6 + Ly / 2; const cx = a[0] + ux * d + uz * sg * off, cz = a[1] + uz * d - ux * sg * off;
          if (inWater(cx, cz) && inWater(cx + uz * sg * Ly / 2, cz - ux * sg * Ly / 2)) yachtsAt.push([cx, cz, Math.atan2(uz * sg, -ux * sg), Ly]); } } }
    // ao longo do cais do porto (popa para o cais)
    for (const c of OSM.coast) { const P = c.map(([x, n]) => [x, -n]);
      for (let k = 0; k < P.length - 1; k++) { const a = P[k], b = P[k + 1], l = Math.hypot(b[0] - a[0], b[1] - a[1]); if (l < 2) continue; const ux = (b[0] - a[0]) / l, uz = (b[1] - a[1]) / l;
        for (let d = 3; d < l - 2; d += 6 + rnd() * 3) { const px = a[0] + ux * d, pz = a[1] + uz * d; if (!(px > -330 && px < 160 && pz > 0 && pz < 600)) continue;
          const Ly = 10 + rnd() * rnd() * 34; for (const sg of [1, -1]) { const cx = px + uz * sg * (Ly / 2 + 1.5), cz = pz - ux * sg * (Ly / 2 + 1.5); if (inWater(cx, cz) && inWater(cx + uz * sg * Ly / 2, cz - ux * sg * Ly / 2)) { yachtsAt.push([cx, cz, Math.atan2(uz * sg, -ux * sg), Ly]); break; } } } } }
  }
  {
    // iate a motor e veleiro, unidade de 1 m de comprimento (escala pelo tamanho); cores por vértice
    const parts = (kind) => { const B = []; const box = (w, h, l, x, y, z, c, rx = 0) => B.push({ g: new THREE.BoxGeometry(w, h, l), m: new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, 0, 0)), new THREE.Vector3(1, 1, 1)), c: new THREE.Color(c) });
      const cone = (r, l, z, y, c) => { const g = new THREE.ConeGeometry(r, l, 4, 1); g.rotateY(Math.PI / 4); g.rotateX(Math.PI / 2); g.scale(1, 0.45, 1); B.push({ g, m: new THREE.Matrix4().makeTranslation(0, y, z), c: new THREE.Color(c) }); };
      if (kind === 0) { box(0.27, 0.1, 0.8, 0, 0.05, -0.05, '#f7f8fa'); cone(0.19, 0.3, 0.5, 0.05, '#f7f8fa'); box(0.25, 0.006, 0.78, 0, 0.102, -0.05, '#b98b5b'); box(0.2, 0.065, 0.42, 0, 0.14, -0.08, '#f7f8fa'); box(0.205, 0.028, 0.4, 0, 0.145, -0.08, '#1f2a3a'); box(0.15, 0.05, 0.22, 0, 0.2, -0.1, '#f4f5f7'); box(0.152, 0.022, 0.2, 0, 0.205, -0.1, '#1f2a3a'); box(0.27, 0.012, 0.8, 0, 0.012, -0.05, '#1d3e66'); }
      else { box(0.24, 0.085, 0.82, 0, 0.042, -0.04, '#fbfbfb'); cone(0.17, 0.28, 0.5, 0.042, '#fbfbfb'); box(0.22, 0.005, 0.8, 0, 0.086, -0.04, '#c9a77a'); box(0.13, 0.045, 0.26, 0, 0.11, -0.06, '#f2f2f2'); box(0.012, 1.25, 0.012, 0, 0.7, 0.08, '#d8dade'); box(0.01, 0.01, 0.4, 0, 0.2, -0.12, '#d8dade'); box(0.245, 0.01, 0.82, 0, 0.012, -0.04, kind === 1 ? '#7a1c1c' : '#14315a'); }
      // junta num só BufferGeometry com cor
      const P = [], Nn = [], C = []; for (const { g, m, c } of B) { const gg = g.toNonIndexed(); gg.applyMatrix4(m); const p = gg.attributes.position.array, n = gg.attributes.normal.array; for (let i = 0; i < p.length; i += 3) { P.push(p[i], p[i + 1], p[i + 2]); Nn.push(n[i], n[i + 1], n[i + 2]); C.push(c.r, c.g, c.b); } }
      const G = new THREE.BufferGeometry(); G.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); G.setAttribute('normal', new THREE.Float32BufferAttribute(Nn, 3)); G.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); return G; };
    const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.3, metalness: 0.05 });
    const kinds = [0, 1, 2].map((k) => new THREE.InstancedMesh(parts(k), mat, yachtsAt.length)); const cnt = [0, 0, 0]; const d = new THREE.Object3D();
    for (const [x, z, yaw, Ly] of yachtsAt) { const k = Ly > 22 ? 0 : (rnd() < 0.55 ? 1 + (rnd() < 0.5 ? 1 : 0) : 0); d.position.set(x, 0.0, z); d.rotation.set(0, yaw, 0); d.scale.set(Ly, k ? Math.min(Ly, 14) : Ly, Ly); d.updateMatrix(); kinds[k].setMatrixAt(cnt[k]++, d.matrix); }
    kinds.forEach((m, k) => { m.count = cnt[k]; m.castShadow = true; group.add(m); });
  }

  // ------------------------------------------------------------ árvores: palmeiras ao longo da pista + pinheiros nos parques
  {
    const trunkG = new THREE.CylinderGeometry(0.16, 0.27, 1, 7); trunkG.translate(0, 0.5, 0);
    const frondG = (() => { const P = [], Nn = []; for (let k = 0; k < 9; k++) { const a = k / 9 * Math.PI * 2; const g = new THREE.PlaneGeometry(0.9, 3.6, 1, 4); const pa = g.attributes.position; for (let v = 0; v < pa.count; v++) { const yy = pa.getY(v) + 1.8; pa.setXYZ(v, pa.getX(v) * (1 - yy / 4.2), -0.12 * yy * yy, yy); } g.rotateX(-0.25); g.rotateY(a); const gg = g.toNonIndexed(); gg.computeVertexNormals(); P.push(...gg.attributes.position.array); Nn.push(...gg.attributes.normal.array); } const G = new THREE.BufferGeometry(); G.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); G.setAttribute('normal', new THREE.Float32BufferAttribute(Nn, 3)); return G; })();
    const palmSpots = [];
    for (let i = 0; i < N; i += 7) { if (tunI(i)) continue; for (const sg of [1, -1]) { if (rnd() < 0.45) continue; const l = sg * (sideW(i, sg) + 4.0); const x = X[i] + NX[i] * l, z = Z[i] + NZ[i] * l; if (ground(x, z) < 0.5) continue; palmSpots.push([x, YE[i] + 0.16, z, 7 + rnd() * 6]); } }
    const tr = new THREE.InstancedMesh(trunkG, new THREE.MeshStandardMaterial({ color: 0x8b6f4e, roughness: 0.95 }), palmSpots.length);
    const fr = new THREE.InstancedMesh(frondG, new THREE.MeshStandardMaterial({ color: 0x3f7a35, roughness: 0.8, side: THREE.DoubleSide }), palmSpots.length);
    const d = new THREE.Object3D(); palmSpots.forEach(([x, y, z, h], k) => { d.position.set(x, y, z); d.rotation.set(0, rnd() * 6, (rnd() - 0.5) * 0.08); d.scale.set(1, h, 1); d.updateMatrix(); tr.setMatrixAt(k, d.matrix); d.position.y = y + h; d.scale.set(1, 1, 1); d.updateMatrix(); fr.setMatrixAt(k, d.matrix); });
    tr.castShadow = fr.castShadow = true; group.add(tr, fr);
    // pinheiros-mansos e ciprestes nos jardins (Cassino, Princesse Grace...)
    const pine = []; const inPoly = (x, n, P) => { let c = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const [xi, yi] = P[i], [xj, yj] = P[j]; if (((yi > n) !== (yj > n)) && x < (xj - xi) * (n - yi) / (yj - yi) + xi) c = !c; } return c; };
    for (const P of OSM.parks) { if (P.length < 3) continue; let mnx = 1e9, mxx = -1e9, mnn = 1e9, mxn = -1e9; P.forEach(([x, n]) => { mnx = Math.min(mnx, x); mxx = Math.max(mxx, x); mnn = Math.min(mnn, n); mxn = Math.max(mxn, n); });
      if (mxx < TR.X0 || mnx > TR.X1 || mxn < TR.N0 || mnn > TR.N1) continue; const area = (mxx - mnx) * (mxn - mnn); const nT = Math.min(160, Math.floor(area / 90));
      for (let k = 0; k < nT; k++) { const x = mnx + rnd() * (mxx - mnx), n = mnn + rnd() * (mxn - mnn); if (!inPoly(x, n, P)) continue; const g = ground(x, -n); if (g < 0.5) continue; let near = false; for (let i = 0; i < N; i += 3) { if (Math.abs(X[i] - x) < 16 && Math.abs(Z[i] + n) < 16 && Math.hypot(X[i] - x, Z[i] + n) < 13) { near = true; break; } } if (!near) pine.push([x, g, -n, rnd() < 0.25]); } }
    const crownG = new THREE.IcosahedronGeometry(1, 1), cypG = new THREE.ConeGeometry(0.9, 1, 7); cypG.translate(0, 0.5, 0);
    const cr = new THREE.InstancedMesh(crownG, new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.9, flatShading: true }), pine.length);
    const tk = new THREE.InstancedMesh(trunkG, new THREE.MeshStandardMaterial({ color: 0x5e4a36, roughness: 0.9 }), pine.length);
    const cc = new THREE.Color(); pine.forEach(([x, y, z, cyp], k) => { const h = cyp ? 9 + rnd() * 5 : 6 + rnd() * 5;
      d.position.set(x, y, z); d.rotation.set(0, rnd() * 6, 0); d.scale.set(1, cyp ? 1.5 : h * 0.65, 1); d.updateMatrix(); tk.setMatrixAt(k, d.matrix);
      if (cyp) { d.scale.set(1.3, h, 1.3); d.position.y = y + 1; } else { d.position.y = y + h * 0.7; d.scale.set(3 + rnd() * 2, 1.6 + rnd() * 0.8, 3 + rnd() * 2); }
      d.updateMatrix(); cr.setMatrixAt(k, d.matrix); cc.setHSL(0.27 + rnd() * 0.06, 0.4, 0.2 + rnd() * 0.1); cr.setColorAt(k, cc); });
    cr.castShadow = true; group.add(cr, tk);
  }

  // ------------------------------------------------------------ arquibancadas temporárias e boxes de 1988
  const seatT = canvasTex(256, 256, (x, w, h) => { for (let r = 0; r < 16; r++) { x.fillStyle = r % 2 ? '#2b5fb4' : '#22509c'; x.fillRect(0, r * 16, w, 16); } for (let i = 0; i < 3400; i++) { x.fillStyle = ['#f4f4f4', '#e10600', '#ffd60a', '#1b1b1b', '#3fa34d', '#f0c9a8', '#d8a27a', '#1d4fa8'][Math.floor(rnd() * 8)]; x.fillRect(rnd() * w, Math.floor(rnd() * 16) * 16 + 3, 4, 8); } });
  seatT.repeat.set(6, 1);
  const stand = (s0, s1, sg, depth = 12, hgt = 7) => { for (let s = s0; s < s1; s += 6) { const lat = sg * ((sg > 0 ? WL[0] : WR[0]) + 5.4 + depth / 2); const [x, z, yaw] = T.pos(s, lat); const g = new THREE.Group(); g.position.set(x, T.y(s) + 0.16, z); g.rotation.y = yaw; group.add(g);
      const st = new THREE.Mesh(new THREE.BoxGeometry(depth, hgt, 6.05), new THREE.MeshStandardMaterial({ map: seatT, roughness: 0.9 })); st.position.y = hgt / 2; st.rotation.z = sg * 0.0; g.add(st);
      const fr_ = new THREE.Mesh(new THREE.BoxGeometry(depth + 0.4, 0.3, 6.1), new THREE.MeshStandardMaterial({ color: 0xe9ecef, roughness: 0.6 })); fr_.position.y = hgt + 2.2; g.add(fr_); st.castShadow = fr_.castShadow = true; } };
  stand(T.length - 160, T.length - 20, 1, 14, 8); stand(S.piscine - 30, S.piscine + 70, 1, 10, 6); stand(S.sainte_devote + 25, S.sainte_devote + 70, -1, 10, 6);
  { const cols = [['#f4f4f2', '#ff2d1a'], ['#d10f14', '#f4f4f2'], ['#0f4fa8', '#f4f4f2'], ['#f6d200', '#16181d'], ['#16181d', '#c9a43a'], ['#1b3f9a', '#f4f4f2']];
    for (let k = 0; k < 18; k++) { const s = T.length - 150 + k * 8; const lat = -(WR[0] + 7.5); const [x, z, yaw] = T.pos(s, lat); const [c1, c2] = cols[Math.floor(k / 3) % cols.length];
      const g = new THREE.Group(); g.position.set(x, T.y(s) + 0.16, z); g.rotation.y = yaw; group.add(g);
      const box = new THREE.Mesh(new THREE.BoxGeometry(6, 3.4, 7.8), new THREE.MeshStandardMaterial({ color: c1, roughness: 0.6 })); box.position.y = 1.7; box.castShadow = true; g.add(box);
      const band = new THREE.Mesh(new THREE.BoxGeometry(6.05, 0.6, 7.85), new THREE.MeshStandardMaterial({ color: c2, roughness: 0.6 })); band.position.y = 3.0; g.add(band); } }

  const update = (t) => { waterN.offset.set(t * 0.012, t * 0.007); };
  return { group, T, S, meta, ground, inTunnel, update, sea, ARM };
}
