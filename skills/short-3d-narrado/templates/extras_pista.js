// extras_pista.js — "vestir" a pista de buildRealTrack() (real_track.js) com detalhes que faltam.
// Tudo procedural ou CC0 (Poly Haven). Não altera real_track.js: recebe o objeto que ele devolve.
//
//   const T = buildRealTrack(THREE, csv, {...});  scene.add(T.group);
//   const X = await vestirPista(THREE, T, { tex: 'assets/tex', pneus: true, alambrado: true, placas: 'anos80', passarela: [0.18], grama: { s0: 0, s1: 220 } });
//
// Convenções iguais às de real_track.js: OUT(i) = lado de fora da curva, side(i, sg) = meia-largura.
export async function vestirPista(THREE, T, o = {}) {
  const { X, Z, NX, NZ, WL, WR, KS, N, YE } = T; const STEP = T.length / N;
  const W = (i) => ((i % N) + N) % N, side = (i, sg) => (sg > 0 ? WL[i] : WR[i]);
  const OUT = (i) => (KS[i] > 0 ? -1 : 1), strong = (i) => Math.abs(KS[i]) > 0.012;
  const at = (i, lat) => [X[i] + NX[i] * lat, YE[i], Z[i] + NZ[i] * lat];
  const yaw = (i) => Math.atan2(-NZ[i], NX[i]); // rumo da pista = atan2(TX, TZ), pois N = (TZ, -TX)
  const group = new THREE.Group(); T.group.add(group);
  let seed = o.seed || 3; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const loader = new THREE.TextureLoader();
  const tex = (p, srgb, rep) => new Promise((ok) => loader.load(p, (t) => { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; if (srgb) t.colorSpace = THREE.SRGBColorSpace; if (rep) t.repeat.set(...rep); ok(t); }, undefined, () => ok(null)));
  const pbr = async (dir, name, rep) => {
    const [map, normalMap, roughnessMap] = await Promise.all([tex(`${dir}/${name}_diff_2k.jpg`, true, rep), tex(`${dir}/${name}_nor_gl_2k.jpg`, false, rep), tex(`${dir}/${name}_rough_2k.jpg`, false, rep)]);
    return { map, normalMap, roughnessMap };
  };

  // 1) ASFALTO PBR de autódromo (Poly Haven asphalt_track, CC0): troca só os mapas do material existente.
  //    UV da fita: u = 0..1 na largura, v = metros/40 -> repeat (largura/4 m, 40/4 m) = textura de ~4 m.
  if (o.tex) {
    const a = await pbr(`${o.tex}/asphalt_track`, 'asphalt_track', [3, 10]);
    if (a.map) { Object.assign(T.roadMat, a, { color: new THREE.Color(0xd8d8d8), roughness: 1.0, normalScale: new THREE.Vector2(0.6, 0.6) }); T.roadMat.needsUpdate = true; }
  }

  // fita genérica (cópia do ribbon de real_track, com máscara e altura)
  function ribbon(lat0, lat1, y, mat, vScale = 1, mask = null) {
    const P = [], U = [], I = [], rows = []; let vi = 0;
    for (let i = 0; i <= N; i++) { const ii = W(i); if (mask && !mask(ii) && !(mask(W(ii - 1)) || mask(W(ii + 1)))) { rows.push(-1); continue; }
      const a = lat0(ii), b = lat1(ii); P.push(...at(ii, a).map((v, k) => (k === 1 ? v + y : v)), ...at(ii, b).map((v, k) => (k === 1 ? v + y : v)));
      U.push(0, (i * STEP) / vScale, 1, (i * STEP) / vScale); rows.push(vi++); }
    for (let i = 0; i < rows.length - 1; i++) { if (rows[i] < 0 || rows[i + 1] < 0) continue; const a = rows[i] * 2, b = rows[i + 1] * 2; I.push(a, a + 1, b, a + 1, b + 1, b); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setIndex(I); g.computeVertexNormals();
    const m = new THREE.Mesh(g, mat); m.receiveShadow = true; group.add(m); return m;
  }

  // 2) BRITA PBR por cima da brita chapada (mesma faixa, 1 cm acima) + faixa de grama PBR rente à pista
  if (o.tex) {
    const gv = await pbr(`${o.tex}/gravel_stones`, 'gravel_stones', [4, 1]);
    if (gv.map) ribbon((i) => OUT(i) * (side(i, OUT(i)) + 2.2), (i) => OUT(i) * (side(i, OUT(i)) + 20.2), 0.006, new THREE.MeshStandardMaterial({ ...gv, color: 0xe8dcc4 }), 4, strong);
    const gr = await pbr(`${o.tex}/grass_ground`, 'grass_ground', [2, 1]);
    if (gr.map) for (const sg of [1, -1]) ribbon((i) => sg * (side(i, sg) + 1.3), (i) => sg * (side(i, sg) + 7), 0.002, new THREE.MeshStandardMaterial({ ...gr, color: 0xb8d0a0 }), 5, (i) => !(strong(i) && OUT(i) === sg));
  }

  // 3) MURO DE PNEUS na brita das curvas fortes (pilhas de 3, faixa branca/vermelha) — 1 draw call
  if (o.pneus) {
    const tyreG = new THREE.TorusGeometry(0.33, 0.14, 8, 16); tyreG.rotateX(Math.PI / 2);
    const idx = []; for (let i = 0; i < N; i++) if (strong(i)) idx.push(i);
    const per = Math.max(1, Math.round(0.95 / STEP)), cnt = Math.ceil(idx.length / per) * 3 * 2;
    const im = new THREE.InstancedMesh(tyreG, new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.92 }), cnt);
    const d = new THREE.Object3D(), c = new THREE.Color(); let n = 0;
    for (let k = 0; k < idx.length; k += per) { const i = idx[k], sg = OUT(i), lat = sg * (side(i, sg) + 21.4);
      for (let row = 0; row < 2; row++) for (let h = 0; h < 3; h++) { if (n >= cnt) break;
        const p = at(i, lat + sg * row * 0.66); d.position.set(p[0], p[1] + 0.14 + h * 0.28, p[2]); d.rotation.set(0, rnd(), 0); d.updateMatrix(); im.setMatrixAt(n, d.matrix);
        c.set(h === 1 && row === 0 ? ((k / per) % 2 ? 0xd4171e : 0xf2f2f2) : 0x1c1c1e); im.setColorAt(n++, c); } }
    im.count = n; im.castShadow = im.receiveShadow = true; group.add(im);
  }

  // 4) ALAMBRADO (catch fence) atrás do guard-rail: postes instanciados + tela alpha procedural
  if (o.alambrado) {
    const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d');
    x.strokeStyle = 'rgba(200,205,210,1)'; x.lineWidth = 3; x.beginPath(); x.moveTo(0, 0); x.lineTo(64, 64); x.moveTo(64, 0); x.lineTo(0, 64); x.stroke();
    const mesh = new THREE.CanvasTexture(c); mesh.wrapS = mesh.wrapT = THREE.RepeatWrapping; mesh.anisotropy = 8;
    const mat = new THREE.MeshStandardMaterial({ map: mesh, alphaTest: 0.35, side: THREE.DoubleSide, metalness: 0.6, roughness: 0.4 });
    mesh.repeat.set(1, 0.25 * 4); // ~6 furos por metro de altura (4 m)
    for (const sg of [1, -1]) {
      const latF = (i) => sg * (side(i, sg) + (strong(i) && OUT(i) === sg ? 23 : 8));
      const P = [], U = [], I = []; for (let i = 0; i <= N; i++) { const ii = W(i), p = at(ii, latF(ii)); P.push(p[0], p[1] + 1.0, p[2], p[0], p[1] + 4.2, p[2]); U.push((i * STEP) / 0.25 / 4, 0, (i * STEP) / 0.25 / 4, 3.2 * 1.0); if (i) { const a = (i - 1) * 2; I.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setIndex(I); g.computeVertexNormals();
      group.add(new THREE.Mesh(g, mat));
      const every = Math.round(4 / STEP), poles = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.05, 0.05, 4.2, 6), new THREE.MeshStandardMaterial({ color: 0x8c939c, metalness: 0.7, roughness: 0.4 }), Math.ceil(N / every));
      const d = new THREE.Object3D(); let n = 0; for (let i = 0; i < N; i += every) { const p = at(i, latF(i)); d.position.set(p[0], p[1] + 2.1, p[2]); d.updateMatrix(); poles.setMatrixAt(n++, d.matrix); }
      poles.count = n; poles.castShadow = true; group.add(poles);
    }
  }

  // 5) PLACAS DE PUBLICIDADE de época (marcas FICTÍCIAS — nunca logos reais) no guard-rail externo das retas
  if (o.placas) {
    const eras = { anos70: ['#f4d000', '#c8102e', '#ffffff', '#1d1d1b', '#00843d'], anos80: ['#e10600', '#ffffff', '#0033a0', '#ffd100', '#111111'], anos90: ['#00a3e0', '#ff6a13', '#ffffff', '#6d2077', '#e4002b'] };
    const pal = eras[o.placas] || eras.anos80, nomes = o.marcas || ['VELOX', 'TURBOIL', 'PISTA', 'GRIPPA', 'CORSA', 'NITRO', 'SOLARE', 'MOTRIX'];
    const cv = document.createElement('canvas'); cv.width = 1024; cv.height = 64 * nomes.length; const x = cv.getContext('2d');
    nomes.forEach((nm, k) => { const bg = pal[k % pal.length], fg = pal[(k + 2) % pal.length] === bg ? '#000' : pal[(k + 2) % pal.length];
      x.fillStyle = bg; x.fillRect(0, k * 64, 1024, 64); x.fillStyle = fg; x.font = 'italic 900 50px Arial Black, Arial'; x.textBaseline = 'middle';
      for (let r = 0; r < 3; r++) x.fillText(nm, 40 + r * 340, k * 64 + 34); });
    const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
    const geo = new THREE.PlaneGeometry(6, 0.9), mat = new THREE.MeshStandardMaterial({ map: t, roughness: 0.6, side: THREE.DoubleSide });
    const every = Math.round(6.2 / STEP), im = new THREE.InstancedMesh(geo, mat, Math.ceil(N / every) * 2);
    // UV por instância: atributo 'band' escolhe a faixa da marca
    const band = new Float32Array(im.count); geo.setAttribute('band', new THREE.InstancedBufferAttribute(band, 1));
    mat.onBeforeCompile = (s) => { s.uniforms.nb = { value: nomes.length }; s.vertexShader = 'attribute float band; uniform float nb;\n' + s.vertexShader.replace('#include <uv_vertex>', '#include <uv_vertex>\n#ifdef USE_MAP\nvMapUv = vec2(uv.x, (uv.y + (nb - 1.0 - band)) / nb);\n#endif'); };
    const d = new THREE.Object3D(); let n = 0;
    for (let i = 0; i < N; i += every) { if (Math.abs(KS[i]) > 0.004) continue; for (const sg of [1, -1]) { const p = at(i, sg * (side(i, sg) + 6.7));
      d.position.set(p[0], p[1] + 0.8, p[2]); d.rotation.set(0, yaw(i) - (Math.PI / 2) * sg, 0); d.updateMatrix(); im.setMatrixAt(n, d.matrix); band[n++] = Math.floor(rnd() * nomes.length); } }
    im.count = n; group.add(im);
  }

  // 6) PASSARELA / PÓRTICO sobre a pista (estilo "ponte de pneu" genérica) em frações da volta (0..1)
  for (const f of o.passarela || []) {
    const i = W(Math.round(f * N)), w = WL[i] + WR[i] + 14, g = new THREE.Group();
    const steel = new THREE.MeshStandardMaterial({ color: 0xe8e8e8, metalness: 0.3, roughness: 0.5 });
    const deck = new THREE.Mesh(new THREE.BoxGeometry(w, 1.6, 3), steel); deck.position.y = 7.2; g.add(deck);
    const banner = document.createElement('canvas'); banner.width = 1024; banner.height = 96; const bx = banner.getContext('2d');
    bx.fillStyle = o.corPassarela || '#ffd100'; bx.fillRect(0, 0, 1024, 96); bx.fillStyle = '#111'; bx.font = 'italic 900 72px Arial Black, Arial'; bx.textAlign = 'center'; bx.textBaseline = 'middle'; bx.fillText(o.textoPassarela || 'GRANDE PRÊMIO', 512, 52);
    const bt = new THREE.CanvasTexture(banner); bt.colorSpace = THREE.SRGBColorSpace;
    for (const zz of [1.51, -1.51]) { const b = new THREE.Mesh(new THREE.PlaneGeometry(w * 0.9, 1.4), new THREE.MeshStandardMaterial({ map: bt, roughness: 0.5 })); b.position.set(0, 7.2, zz); if (zz < 0) b.rotation.y = Math.PI; g.add(b); }
    for (const xx of [-w / 2 + 1, w / 2 - 1]) { const leg = new THREE.Mesh(new THREE.BoxGeometry(1.2, 7.2, 2.4), steel); leg.position.set(xx, 3.6, 0); leg.castShadow = true; g.add(leg); }
    const c = at(i, (WL[i] - WR[i]) / 2); g.position.set(c[0], c[1], c[2]); g.rotation.y = yaw(i); deck.castShadow = true; group.add(g);
  }

  // 7) GRAMA INSTANCIADA (tufos em cartão cruzado) só no trecho filmado — barata e muda o plano baixo
  if (o.grama) {
    const c = document.createElement('canvas'); c.width = 128; c.height = 128; const x = c.getContext('2d');
    for (let k = 0; k < 70; k++) { const bx = 10 + rnd() * 108, h = 50 + rnd() * 75; x.strokeStyle = `hsl(${95 + rnd() * 25},${45 + rnd() * 20}%,${22 + rnd() * 18}%)`; x.lineWidth = 2 + rnd() * 2; x.beginPath(); x.moveTo(bx, 128); x.quadraticCurveTo(bx + (rnd() - 0.5) * 20, 128 - h * 0.6, bx + (rnd() - 0.5) * 30, 128 - h); x.stroke(); }
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
    const blade = new THREE.PlaneGeometry(0.7, 0.45); blade.translate(0, 0.22, 0); const b2 = blade.clone().rotateY(Math.PI / 2);
    const { mergeGeometries } = await import('./vendor/BufferGeometryUtils.js'); const geo = mergeGeometries([blade, b2]);
    const mat = new THREE.MeshStandardMaterial({ map: t, alphaTest: 0.5, side: THREE.DoubleSide, roughness: 1 });
    const i0 = Math.floor((o.grama.s0 / T.length) * N), i1 = Math.floor((o.grama.s1 / T.length) * N), dens = o.grama.densidade || 14;
    const im = new THREE.InstancedMesh(geo, mat, (i1 - i0) * dens * 2); const d = new THREE.Object3D(); let n = 0;
    for (let ii = i0; ii < i1; ii++) { const i = W(ii); for (const sg of [1, -1]) { if (strong(i) && OUT(i) === sg) continue; for (let k = 0; k < dens; k++) {
      const p = at(i, sg * (side(i, sg) + 1.5 + rnd() * 5.3)); d.position.set(p[0] + (rnd() - 0.5) * STEP, p[1], p[2] + (rnd() - 0.5) * STEP); d.rotation.set(0, rnd() * 6.3, 0); const s = 0.6 + rnd() * 0.8; d.scale.set(s, s, s); d.updateMatrix(); im.setMatrixAt(n++, d.matrix); } } }
    im.count = n; im.receiveShadow = true; group.add(im);
  }
  return { group };
}
