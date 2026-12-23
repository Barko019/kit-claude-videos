// real_track.js — pista com TRAÇADO REAL a partir da linha central (CSV TUMFTM racetrack-database: x_m,y_m,w_tr_right_m,w_tr_left_m)
// Asfalto liso (sem rachaduras), com desgaste suave, faixa de borracha no traçado ideal, marcas de freada,
// zebras nas curvas, brita por fora das curvas fortes, grama com faixas de corte e linhas brancas nas bordas.
//
// uso:
//   import { buildRealTrack } from '/__skill__/real_track.js';
//   const csv = await (await fetch('assets/Budapest.csv')).text();
//   const T = buildRealTrack(THREE, csv, { flipY: true });
//   scene.add(T.group);
//   const [x, z, yaw] = T.pos(s, lateral);   // s = metros desde a linha de chegada; lateral (+ = esquerda) em metros
//   T.length, T.racing(s) (deslocamento do traçado ideal), T.drawMap(ctx, w, h, pad) (minimapa 2D), T.curv(s)
// Convenção do carro (f1_period_cars): nariz para +z com yaw 0. pos() devolve o yaw já nesse padrão.

export function buildRealTrack(THREE, csvText, opts = {}) {
  const STEP = opts.step || 2.0;
  const DES = !!opts.desert; // deserto (Bahrein, Abu Dhabi): areia no lugar da grama, palmeiras, dunas
  const flip = opts.flipY !== false ? -1 : 1;
  let seed = opts.seed || 7; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  // ---------- leitura e reamostragem por comprimento de arco (laço fechado)
  const raw = csvText.split(/\r?\n/).filter((l) => l && l[0] !== '#').map((l) => l.split(',').map(Number));
  const P = raw.map(([x, y, wr, wl]) => ({ x, z: flip * y, wr, wl }));
  const cum = [0]; for (let i = 1; i <= P.length; i++) { const a = P[i - 1], b = P[i % P.length]; cum.push(cum[i - 1] + Math.hypot(b.x - a.x, b.z - a.z)); }
  const LEN0 = cum[P.length];
  const N = Math.round(LEN0 / STEP); const LEN = LEN0;
  const X = new Float32Array(N), Z = new Float32Array(N), WR = new Float32Array(N), WL = new Float32Array(N);
  let j = 0;
  for (let i = 0; i < N; i++) {
    const s = (i / N) * LEN0; while (cum[j + 1] < s) j++;
    const a = P[j], b = P[(j + 1) % P.length], k = (s - cum[j]) / Math.max(1e-6, cum[j + 1] - cum[j]);
    X[i] = a.x + (b.x - a.x) * k; Z[i] = a.z + (b.z - a.z) * k; WR[i] = a.wr + (b.wr - a.wr) * k; WL[i] = a.wl + (b.wl - a.wl) * k;
  }
  const W = (i) => ((i % N) + N) % N;
  // suaviza a linha central (tira o serrilhado do GPS)
  for (let it = 0; it < 3; it++) { const x2 = X.slice(), z2 = Z.slice(); for (let i = 0; i < N; i++) { X[i] = (x2[W(i - 1)] + 2 * x2[i] + x2[W(i + 1)]) / 4; Z[i] = (z2[W(i - 1)] + 2 * z2[i] + z2[W(i + 1)]) / 4; } }
  // tangente, normal (esquerda) e curvatura com sinal (+ = curva para a esquerda)
  const TX = new Float32Array(N), TZ = new Float32Array(N), K = new Float32Array(N);
  for (let i = 0; i < N; i++) { const dx = X[W(i + 1)] - X[W(i - 1)], dz = Z[W(i + 1)] - Z[W(i - 1)], l = Math.hypot(dx, dz) || 1; TX[i] = dx / l; TZ[i] = dz / l; }
  for (let i = 0; i < N; i++) { const a = Math.atan2(TX[W(i + 1)], TZ[W(i + 1)]) - Math.atan2(TX[W(i - 1)], TZ[W(i - 1)]); K[i] = Math.atan2(Math.sin(a), Math.cos(a)) / (2 * STEP); }
  const smooth = (A, r) => { const B = new Float32Array(N); for (let i = 0; i < N; i++) { let s = 0; for (let d = -r; d <= r; d++) s += A[W(i + d)]; B[i] = s / (2 * r + 1); } return B; };
  const KS = smooth(K, 6); // ~12 m
  // normal à esquerda do sentido de marcha (yaw 0 = +z, esquerda = +x quando olhando +z? usamos n = (tz, -tx) girado)
  const NX = new Float32Array(N), NZ = new Float32Array(N); for (let i = 0; i < N; i++) { NX[i] = TZ[i]; NZ[i] = -TX[i]; }
  // o sinal de K: rotação positiva de atan2(tx,tz) => curva para a +normal? calibra: lado de dentro = sign(K) * n
  // traçado ideal: por dentro no ápice, por fora na entrada e na saída
  const KA = smooth(K, 9), KB = smooth(K, 30);
  const RL = new Float32Array(N);
  for (let i = 0; i < N; i++) { const half = Math.min(WR[i], WL[i]) - 1.6; const v = (KA[i] - 0.55 * (KB[W(i - 22)] + KB[W(i + 22)])) * 260; RL[i] = Math.max(-half, Math.min(half, -v)); }
  const RLS = smooth(RL, 8);
  const idx = (s) => { const f = ((s / LEN) % 1 + 1) % 1 * N; const i = Math.floor(f); return [i, f - i]; };
  const L1 = (A, s) => { const [i, k] = idx(s); return A[i] + (A[W(i + 1)] - A[i]) * k; };
  const pos = (s, lat = 0) => {
    const x = L1(X, s), z = L1(Z, s), tx = L1(TX, s), tz = L1(TZ, s), nx = L1(NX, s), nz = L1(NZ, s);
    return [x + nx * lat, z + nz * lat, Math.atan2(tx, tz)];
  };
  // relevo (opcional): opts.heightAt(s) em metros -> YE; a pista e tudo que vai nela acompanham
  const YE = new Float32Array(N); if (opts.heightAt) for (let i = 0; i < N; i++) YE[i] = opts.heightAt((i / N) * LEN);
  const yAt = (s) => L1(YE, s);
  const racing = (s) => L1(RLS, s);
  const curv = (s) => L1(KS, s);

  const group = new THREE.Group();
  const canvasTex = (w, h, draw) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.anisotropy = 8; return t; };

  // ---------- fita genérica ao longo da pista: de lat0 a lat1 (funções de i), com v em metros
  function ribbon(lat0, lat1, y, mat, vScale = 1, mask = null) {
    const pos_ = [], uv = [], ind = []; let v = 0, vi = 0; const rows = [];
    for (let i = 0; i <= N; i++) {
      const ii = W(i); if (mask && !mask(ii) && !(mask(W(ii - 1)) || mask(W(ii + 1)))) { rows.push(-1); continue; }
      const a = lat0(ii), b = lat1(ii);
      pos_.push(X[ii] + NX[ii] * a, y + YE[ii], Z[ii] + NZ[ii] * a, X[ii] + NX[ii] * b, y + YE[ii], Z[ii] + NZ[ii] * b);
      uv.push(0, (i * STEP) / vScale, 1, (i * STEP) / vScale); rows.push(vi); vi++;
    }
    for (let i = 0; i < rows.length - 1; i++) { if (rows[i] < 0 || rows[i + 1] < 0) continue; const a = rows[i] * 2, b = rows[i + 1] * 2; ind.push(a, a + 1, b, a + 1, b + 1, b); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos_, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(ind); g.computeVertexNormals();
    // normais para cima (a fita é plana)
    const nrm = g.attributes.normal; for (let i = 0; i < nrm.count; i++) nrm.setXYZ(i, 0, 1, 0);
    const m = new THREE.Mesh(g, mat); m.receiveShadow = true; group.add(m); return m;
  }

  // ---------- grama com faixas de corte (quadrado grande sob tudo)
  let minX = 1e9, maxX = -1e9, minZ = 1e9, maxZ = -1e9; for (let i = 0; i < N; i++) { minX = Math.min(minX, X[i]); maxX = Math.max(maxX, X[i]); minZ = Math.min(minZ, Z[i]); maxZ = Math.max(maxZ, Z[i]); }
  const cx = (minX + maxX) / 2, cz = (minZ + maxZ) / 2, span = Math.max(maxX - minX, maxZ - minZ) + 900;
  const grassTex = canvasTex(512, 512, (x, w, h) => { for (let r = 0; r < 8; r++) { x.fillStyle = DES ? (r % 2 ? '#c49c62' : '#c9a36a') : (r % 2 ? '#4f8a33' : '#5a963b'); x.fillRect(0, r * h / 8, w, h / 8); } for (let i = 0; i < 9000; i++) { x.fillStyle = DES ? `rgba(${rnd() < 0.5 ? '120,85,45' : '240,215,170'},${0.08 + rnd() * 0.1})` : `rgba(${rnd() < 0.5 ? '30,60,20' : '170,200,110'},${0.06 + rnd() * 0.08})`; x.fillRect(rnd() * w, rnd() * h, 2, 2); } });
  grassTex.colorSpace = THREE.SRGBColorSpace; grassTex.wrapS = grassTex.wrapT = THREE.RepeatWrapping; grassTex.repeat.set(span / 40, span / 40);
  const grass = new THREE.Mesh(new THREE.PlaneGeometry(span, span), new THREE.MeshStandardMaterial({ map: grassTex, roughness: 0.95 }));
  grass.rotation.x = -Math.PI / 2; grass.position.set(cx, -0.02, cz); grass.receiveShadow = true; group.add(grass); grass.visible = !opts.noGrass;

  // ---------- brita por fora das curvas fortes
  const OUT = (i) => (KS[i] > 0 ? -1 : 1); // lado de fora = oposto do lado de dentro
  const strong = (i) => Math.abs(KS[i]) > 0.012;
  const gravelTex = canvasTex(256, 256, (x, w, h) => { x.fillStyle = '#c9b48a'; x.fillRect(0, 0, w, h); for (let i = 0; i < 9000; i++) { const g = 150 + rnd() * 80; x.fillStyle = `rgba(${g},${g * 0.9},${g * 0.7},0.6)`; x.fillRect(rnd() * w, rnd() * h, 2, 2); } });
  gravelTex.colorSpace = THREE.SRGBColorSpace; gravelTex.wrapS = gravelTex.wrapT = THREE.RepeatWrapping;
  const gravelMat = new THREE.MeshStandardMaterial({ map: gravelTex, roughness: 1 }); gravelTex.repeat.set(3, 1 / 8);
  // alarga a brita em volta do ponto de máxima curvatura
  if (!opts.noGravel) ribbon((i) => OUT(i) * (side(i, OUT(i)) + 2.2), (i) => OUT(i) * (side(i, OUT(i)) + 2.2 + 18), -0.005, gravelMat, 8, strong);
  function side(i, sg) { return sg > 0 ? WL[i] : WR[i]; }

  // ---------- asfalto liso: grão fino + manchas suaves de desgaste (sem rachaduras)
  const asphTex = canvasTex(512, 1024, (x, w, h) => {
    x.fillStyle = '#56595e'; x.fillRect(0, 0, w, h);
    for (let i = 0; i < 60; i++) { const r = 40 + rnd() * 140, gx = rnd() * w, gy = rnd() * h; const g = x.createRadialGradient(gx, gy, 0, gx, gy, r); const d = rnd() < 0.5; g.addColorStop(0, d ? 'rgba(40,42,46,0.10)' : 'rgba(150,152,156,0.08)'); g.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = g; x.fillRect(gx - r, gy - r, r * 2, r * 2); }
    for (let i = 0; i < 60000; i++) { const g = 80 + rnd() * 70; x.fillStyle = `rgba(${g},${g + 1},${g + 4},0.35)`; x.fillRect(rnd() * w, rnd() * h, 1.3, 1.3); }
  });
  asphTex.colorSpace = THREE.SRGBColorSpace; asphTex.wrapS = asphTex.wrapT = THREE.RepeatWrapping;
  const roadMat = new THREE.MeshStandardMaterial({ map: asphTex, roughness: 0.86, metalness: 0.0, color: opts.roadColor ?? 0xffffff });
  const road = ribbon((i) => WL[i], (i) => -WR[i], 0.0, roadMat, 40);

  // ---------- borracha do traçado ideal (faixa escura de ~2,6 m) + marcas de freada antes das curvas
  const rubTex = canvasTex(128, 1024, (x, w, h) => {
    const g = x.createLinearGradient(0, 0, w, 0); g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(0.5, 'rgba(255,255,255,0.75)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, w, h);
    for (let i = 0; i < 160; i++) { x.fillStyle = `rgba(255,255,255,${0.1 + rnd() * 0.25})`; x.fillRect(w * (0.2 + rnd() * 0.6), rnd() * h, 1 + rnd() * 2, 30 + rnd() * 160); }
  });
  rubTex.wrapT = THREE.RepeatWrapping;
  const rubMat = new THREE.MeshStandardMaterial({ color: 0x15161a, alphaMap: rubTex, transparent: true, depthWrite: false, roughness: 0.7, opacity: 0.22, polygonOffset: true, polygonOffsetFactor: -1 });
  ribbon((i) => RLS[i] + 1.6, (i) => RLS[i] - 1.6, 0.01, rubMat, 30);
  // freadas: trechos onde a curvatura aumenta logo à frente
  const brake = (i) => Math.abs(KS[W(i + 18)]) > 0.012 && Math.abs(KS[i]) < 0.008;
  const skidTex = canvasTex(128, 512, (x, w, h) => { for (let i = 0; i < 26; i++) { const cx_ = w * (0.25 + rnd() * 0.5); x.fillStyle = `rgba(255,255,255,${0.25 + rnd() * 0.45})`; x.fillRect(cx_, rnd() * h * 0.4, 2.5 + rnd() * 2, h * (0.3 + rnd() * 0.6)); } });
  skidTex.wrapT = THREE.RepeatWrapping;
  const skidMat = new THREE.MeshStandardMaterial({ color: 0x0c0d10, alphaMap: skidTex, transparent: true, depthWrite: false, opacity: 0.8, polygonOffset: true, polygonOffsetFactor: -2 });
  ribbon((i) => RLS[i] + 1.5, (i) => RLS[i] - 1.5, 0.012, skidMat, 60, brake);

  // ---------- linhas brancas nas bordas
  const lineMat = new THREE.MeshStandardMaterial({ color: 0xf2f3f5, roughness: 0.6, polygonOffset: true, polygonOffsetFactor: -3 });
  ribbon((i) => WL[i] - 0.15, (i) => WL[i] - 0.32, 0.014, lineMat, 10);
  ribbon((i) => -WR[i] + 0.32, (i) => -WR[i] + 0.15, 0.014, lineMat, 10);

  // ---------- zebras: por dentro no ápice e por fora na saída
  const kerbTex = canvasTex(64, 256, (x, w, h) => { for (let r = 0; r < 4; r++) { x.fillStyle = r % 2 ? '#f4f4f4' : '#d4171e'; x.fillRect(0, r * h / 4, w, h / 4); } x.fillStyle = 'rgba(0,0,0,0.12)'; x.fillRect(0, 0, w * 0.15, h); });
  kerbTex.colorSpace = THREE.SRGBColorSpace; kerbTex.wrapT = THREE.RepeatWrapping;
  const kerbMat = new THREE.MeshStandardMaterial({ map: kerbTex, roughness: 0.55 });
  const corner = (i) => Math.abs(KS[i]) > 0.009;
  const IN = (i) => -OUT(i);
  ribbon((i) => IN(i) * side(i, IN(i)), (i) => IN(i) * (side(i, IN(i)) + 1.3), 0.03, kerbMat, 4, corner);
  const exitK = (i) => Math.abs(KS[W(i - 10)]) > 0.012 && Math.abs(KS[i]) > 0.005;
  ribbon((i) => OUT(i) * side(i, OUT(i)), (i) => OUT(i) * (side(i, OUT(i)) + 1.3), 0.03, kerbMat, 4, exitK);

  // ---------- grid pintado e linha de chegada (s = 0)
  const gridMat = lineMat;
  const finish = new THREE.Group(); group.add(finish);
  { const [x0, z0, yaw] = pos(0); const chkT = canvasTex(256, 32, (x, w, h) => { for (let c = 0; c < 32; c++) for (let r = 0; r < 4; r++) { x.fillStyle = (c + r) % 2 ? '#111' : '#f4f4f4'; x.fillRect(c * 8, r * 8, 8, 8); } });
    chkT.colorSpace = THREE.SRGBColorSpace;
    const ln = new THREE.Mesh(new THREE.PlaneGeometry(WL[0] + WR[0], 1.0), new THREE.MeshStandardMaterial({ map: chkT, roughness: 0.6, polygonOffset: true, polygonOffsetFactor: -4 }));
    ln.rotation.x = -Math.PI / 2; ln.rotation.z = yaw + Math.PI / 2 - Math.PI / 2; const g = new THREE.Group(); g.position.set(x0, 0.016 + YE[0], z0); g.rotation.y = yaw; ln.rotation.set(-Math.PI / 2, 0, Math.PI / 2); g.add(ln); finish.add(g);
    for (let k = 0; k < 12; k++) { const s = -10 - k * 8; const lat = k % 2 ? -2.6 : 2.6; const [gx, gz, gy] = pos(s, lat);
      const gg = new THREE.Group(); gg.position.set(gx, 0.016 + yAt(s), gz); gg.rotation.y = gy; group.add(gg);
      [[0, 0.9, 2.2, 0.14], [-1.05, 0, 0.14, 1.8], [1.05, 0, 0.14, 1.8]].forEach(([ox, oz, w, d]) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), gridMat); m.rotation.x = -Math.PI / 2; m.position.set(ox, 0, oz); gg.add(m); }); } }


  // ---------- cenário: guard-rail, árvores, colinas no horizonte, prédio dos boxes e arquibancada na reta
  if (opts.dress !== false) {
    const armco = new THREE.MeshStandardMaterial({ color: 0xc9ced6, roughness: 0.35, metalness: 0.7, side: THREE.DoubleSide });
    const wallAt = (sg) => (i) => sg * (side(i, sg) + (strong(i) && OUT(i) === sg ? 22 : 7));
    [1, -1].forEach((sg) => { const f = wallAt(sg); const pos_ = [], ind = [];
      for (let i = 0; i <= N; i++) { const ii = W(i), l = f(ii); const x = X[ii] + NX[ii] * l, z = Z[ii] + NZ[ii] * l; pos_.push(x, 0.35, z, x, 1.05, z); if (i) { const a = (i - 1) * 2; ind.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos_, 3)); g.setIndex(ind); g.computeVertexNormals(); const m = new THREE.Mesh(g, armco); m.castShadow = true; group.add(m); });
    // grade de ocupação para não plantar árvore em cima da pista
    const near = (x, z, r) => { for (let i = 0; i < N; i += 3) if (Math.hypot(X[i] - x, Z[i] - z) < r) return true; return false; };
    const trunkG = new THREE.CylinderGeometry(0.25, 0.35, 3, 6), crownG = new THREE.IcosahedronGeometry(3.2, 1);
    const NT = opts.trees ?? 1400; const trunks = new THREE.InstancedMesh(trunkG, new THREE.MeshStandardMaterial({ color: 0x5a4330, roughness: 0.9 }), NT);
    const crowns = new THREE.InstancedMesh(crownG, new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.9, flatShading: true }), NT);
    const d = new THREE.Object3D(); const col = new THREE.Color(); let n = 0, tries = 0;
    while (n < NT && tries < NT * 20) { tries++; const i = Math.floor(rnd() * N), sg = rnd() < 0.5 ? 1 : -1, l = sg * (side(i, sg) + 34 + rnd() * 260); const x = X[i] + NX[i] * l + (rnd() - 0.5) * 30, z = Z[i] + NZ[i] * l + (rnd() - 0.5) * 30;
      if (near(x, z, 30)) continue; const sc = 0.8 + rnd() * 1.1;
      d.position.set(x, 1.5 * sc, z); d.rotation.set(0, rnd() * 6, 0); d.scale.set(sc, sc, sc); d.updateMatrix(); trunks.setMatrixAt(n, d.matrix);
      d.position.set(x, (3 + 2.6) * sc, z); d.scale.set(sc * (0.9 + rnd() * 0.3), sc * (1.0 + rnd() * 0.5), sc * (0.9 + rnd() * 0.3)); d.updateMatrix(); crowns.setMatrixAt(n, d.matrix);
      col.setHSL(DES ? 0.2 + rnd() * 0.05 : 0.24 + rnd() * 0.08, 0.45 + rnd() * 0.2, 0.22 + rnd() * 0.12); crowns.setColorAt(n, col); n++; }
    trunks.count = crowns.count = n; crowns.castShadow = true; group.add(trunks, crowns);
    // colinas do vale (Mogyoród) em volta
    const hillM = new THREE.MeshStandardMaterial({ color: DES ? 0xc39a62 : 0x5f8a48, roughness: 1, flatShading: true });
    for (let k = 0; k < 18; k++) { const a = (k / 18) * Math.PI * 2, R = span * 0.62 + rnd() * 160; const h = new THREE.Mesh(new THREE.SphereGeometry(260 + rnd() * 180, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2), hillM); h.scale.y = 0.22 + rnd() * 0.12; h.position.set(cx + Math.cos(a) * R, -2, cz + Math.sin(a) * R); group.add(h); }
    // reta principal: boxes à direita, arquibancada coberta à esquerda
    const bldM = new THREE.MeshStandardMaterial({ color: 0xe9ebee, roughness: 0.6 }), glassM = new THREE.MeshStandardMaterial({ color: 0x2a3a52, roughness: 0.1, metalness: 0.6 });
    const seatT = canvasTex(256, 256, (x, w, h) => { for (let r = 0; r < 16; r++) { x.fillStyle = r % 2 ? '#2b5fb4' : '#1f4f9c'; x.fillRect(0, r * 16, w, 16); } for (let i = 0; i < 2600; i++) { const c = ['#f4f4f4', '#e10600', '#ffd60a', '#1b1b1b', '#3fa34d', '#f0c9a8'][Math.floor(rnd() * 6)]; x.fillStyle = c; x.fillRect(rnd() * w, Math.floor(rnd() * 16) * 16 + 4, 3, 6); } });
    seatT.colorSpace = THREE.SRGBColorSpace; seatT.wrapS = THREE.RepeatWrapping; seatT.repeat.set(8, 1);
    for (let k = -14; k <= 22; k++) { const s0 = k * 14; const [bx, bz, by] = pos(s0, -(WR[0] + 16)); const b = new THREE.Mesh(new THREE.BoxGeometry(18, 9, 14.2), bldM); b.position.set(bx, 4.5, bz); b.rotation.y = by; b.castShadow = true; group.add(b);
      const gl = new THREE.Mesh(new THREE.BoxGeometry(18.1, 2.2, 14.25), glassM); gl.position.set(bx, 6.6, bz); gl.rotation.y = by; group.add(gl);
      if (k > -8 && k < 16) { const [gx, gz, gy] = pos(s0, WL[0] + 16); const st = new THREE.Mesh(new THREE.BoxGeometry(16, 9, 14.2), new THREE.MeshStandardMaterial({ map: seatT, roughness: 0.9 })); st.position.set(gx, 4.5, gz); st.rotation.y = gy; st.rotation.z = 0; group.add(st);
        const rf = new THREE.Mesh(new THREE.BoxGeometry(18, 0.4, 14.2), bldM); rf.position.set(gx, 12.5, gz); rf.rotation.y = gy; rf.castShadow = true; group.add(rf); } }
    // muro dos boxes (concreto) na reta
    for (let k = -14; k <= 22; k++) { const [wx, wz, wy] = pos(k * 14, -(WR[0] + 1.2)); const w_ = new THREE.Mesh(new THREE.BoxGeometry(0.6, 1.1, 14), new THREE.MeshStandardMaterial({ color: 0xdfe2e6, roughness: 0.8 })); w_.position.set(wx, 0.55, wz); w_.rotation.y = wy; w_.castShadow = true; group.add(w_); }
  }
  // ---------- torres de iluminação (corrida noturna: opts.floodlights)
  if (opts.floodlights) {
    const every = opts.floodEvery || 70, nL = Math.floor(LEN / every) * 2;
    const poleG = new THREE.CylinderGeometry(0.25, 0.35, 22, 8), headG = new THREE.BoxGeometry(5, 2.4, 0.5);
    const poles = new THREE.InstancedMesh(poleG, new THREE.MeshStandardMaterial({ color: 0x8a9099, roughness: 0.5, metalness: 0.6 }), nL);
    const heads = new THREE.InstancedMesh(headG, new THREE.MeshBasicMaterial({ color: 0xfff6e0, toneMapped: false }), nL);
    const d = new THREE.Object3D(); let n = 0;
    for (let k = 0; k * every < LEN; k++) for (const sg of [1, -1]) { if (n >= nL) break; const s = k * every + (sg > 0 ? 0 : every / 2);
      const [x, z, yaw] = pos(s, sg * ((sg > 0 ? WL[0] : WR[0]) + 28)); d.rotation.set(0, yaw, 0); d.scale.set(1, 1, 1);
      d.position.set(x, 11, z); d.updateMatrix(); poles.setMatrixAt(n, d.matrix);
      d.position.set(x - Math.cos(yaw) * sg * 0.8, 22, z + Math.sin(yaw) * sg * 0.8); d.rotation.set(0.5 * sg, yaw + Math.PI / 2, 0); d.updateMatrix(); heads.setMatrixAt(n, d.matrix); n++; }
    poles.count = heads.count = n; group.add(poles, heads);
  }
  // ---------- minimapa 2D (traçado real) para HUD
  function drawMap(x, w, h, pad = 20, lw = 10) {
    const sc = Math.min((w - 2 * pad) / (maxX - minX), (h - 2 * pad) / (maxZ - minZ));
    const mx = (px) => pad + (px - minX) * sc + ((w - 2 * pad) - (maxX - minX) * sc) / 2, mz = (pz) => pad + (pz - minZ) * sc + ((h - 2 * pad) - (maxZ - minZ) * sc) / 2;
    x.lineJoin = x.lineCap = 'round';
    [[lw + 8, 'rgba(8,10,16,0.85)'], [lw, '#f4f6fa']].forEach(([l, c]) => { x.strokeStyle = c; x.lineWidth = l; x.beginPath(); for (let i = 0; i <= N; i++) { const ii = W(i); i ? x.lineTo(mx(X[ii]), mz(Z[ii])) : x.moveTo(mx(X[ii]), mz(Z[ii])); } x.stroke(); });
    return { mx, mz };
  }

  return { group, pos, y: yAt, YE, racing, curv, length: LEN, N, X, Z, NX, NZ, WL, WR, KS, drawMap, bounds: { minX, maxX, minZ, maxZ }, roadMat, road };
}
