/**
 * Carros de F1 "de época" procedurais (sem .glb) para o motor Corrida Hybrid.
 *
 * buildPeriodF1Car({ livery, number, helmet, tcam })
 *   livery: ferrari2000 | ferrari2002 | mclaren2000 | williams2000 | jordan2000 | brawn2009 | honda2008 | redbull2009 |
 *           ferrari2009 | mclaren2009 | williams2009 | toyota2009 | mercedes2010 |
 *           ferrari2008 | mclaren2008 | toyota2008 | tororosso2008 |
 *           haas2020 | alphatauri2020 | mercedes2020 | redbull2020 | mclaren2020 | racingpoint2020 | ferrari2020 | renault2020 | (objeto custom)
 *   era >= 2017: pneus largos, asas largas e baixas; era >= 2018: halo. opts.splittable + car.userData.split(k) parte o carro (célula x traseira).
 *   helmet: 'msc' | 'rub' | 'but' | ['#base', '#faixa1', '#faixa2']
 * Retorna THREE.Group (+Z = frente) com userData.spinWheels(dist), userData.setNumber(n), userData.spray (grupo de spray de chuva).
 *
 * Geometria: monocoque e sidepods por "loft" de seções superelípticas (bico alto anos 2000, airbox, coke-bottle),
 * asas multi-elemento por era (2000-02 larga/baixa atrás; 2009 dianteira larga + traseira alta e estreita),
 * pneus sulcados (4 sulcos, 1998-2008) ou slicks (2009), rodas de 13" com raios, letras brancas na lateral,
 * retrovisores, defletores, suspensão em braços, T-cam, entrada do airbox, cockpit, números.
 * Pintura: textura de canvas no UV do loft (u = volta da seção: 0 fundo, .25 lado direito, .5 topo, .75 lado esquerdo;
 * v = ao longo do carro). Sem logotipos reais: só blocos de cor da pintura da época + números.
 */
import * as THREE from './vendor/three.module.js';

const RED = '#d40f14';
const LIVERIES = {
  ferrari2000: { era: 2000, base: RED, wing: RED, endplate: RED, nose: RED, num: '#ffffff', numStroke: '#1a1a1a', carbon: '#15171c', rim: 0xc0c4cc, metal: 0.3, paint: 'ferrari' },
  ferrari2002: { era: 2002, base: RED, wing: RED, endplate: RED, nose: RED, num: '#ffffff', numStroke: '#1a1a1a', carbon: '#15171c', rim: 0xc0c4cc, metal: 0.3, paint: 'ferrari', vodafone: true },
  mclaren2000: { era: 2000, base: '#c9cfd8', wing: '#c9cfd8', endplate: '#1b1d22', nose: '#c9cfd8', num: '#111111', numStroke: '#ffffff', carbon: '#15171c', rim: 0x9ea4ae, metal: 0.75, paint: 'mclaren' },
  williams2000: { era: 2000, base: '#f4f6fa', wing: '#0b2a6b', endplate: '#0b2a6b', nose: '#0b2a6b', num: '#0b2a6b', numStroke: '#ffffff', carbon: '#15171c', rim: 0xb8bcc6, metal: 0.25, paint: 'williams' },
  jordan2000: { era: 2000, base: '#f7c600', wing: '#f7c600', endplate: '#16181d', nose: '#16181d', num: '#111111', numStroke: '#f7c600', carbon: '#15171c', rim: 0x9ea4ae, metal: 0.25, paint: 'jordan' },
  honda2008: { era: 2008, base: '#1f5fa8', wing: '#1f5fa8', endplate: '#2f9a52', nose: '#1f5fa8', num: '#ffffff', numStroke: '#111111', carbon: '#15171c', rim: 0x9ea4ae, metal: 0.25, paint: 'honda' },
  redbull2009: { era: 2009, base: '#1a2550', wing: '#1a2550', endplate: '#1a2550', nose: '#1a2550', num: '#ffffff', numStroke: '#1a2550', carbon: '#15171c', rim: 0x2a2d33, metal: 0.3, paint: 'redbull' },
  ferrari2009: { era: 2009, base: RED, wing: RED, endplate: RED, nose: RED, num: '#ffffff', numStroke: '#1a1a1a', carbon: '#15171c', rim: 0xc0c4cc, metal: 0.3, paint: 'ferrari' },
  mclaren2009: { era: 2009, base: '#c9cfd8', wing: '#c9cfd8', endplate: '#1b1d22', nose: '#c9cfd8', num: '#111111', numStroke: '#ffffff', carbon: '#15171c', rim: 0x9ea4ae, metal: 0.75, paint: 'mclaren' },
  williams2009: { era: 2009, base: '#f4f6fa', wing: '#0b2a6b', endplate: '#0b2a6b', nose: '#0b2a6b', num: '#0b2a6b', numStroke: '#ffffff', carbon: '#15171c', rim: 0xb8bcc6, metal: 0.25, paint: 'williams' },
  toyota2009: { era: 2009, base: '#f4f6fa', wing: '#c8102e', endplate: '#c8102e', nose: '#f4f6fa', num: '#c8102e', numStroke: '#ffffff', carbon: '#15171c', rim: 0xb8bcc6, metal: 0.25, paint: 'toyota' },
  mercedes2010: { era: 2009, base: '#c3c9d2', wing: '#c3c9d2', endplate: '#00b2a9', nose: '#c3c9d2', num: '#111111', numStroke: '#ffffff', carbon: '#15171c', rim: 0x2a2d33, metal: 0.8, paint: 'mercedes' },
  // 2006 (V8, pneus sulcados; Mônaco 2006)
  ferrari2006: { era: 2006, base: RED, wing: RED, endplate: RED, nose: RED, num: '#ffffff', numStroke: '#1a1a1a', carbon: '#15171c', rim: 0xc0c4cc, metal: 0.3, paint: 'ferrari' },
  renault2006: { era: 2006, base: '#1b46a8', wing: '#1b46a8', endplate: '#f6d200', nose: '#f6d200', num: '#16181d', numStroke: '#f6d200', carbon: '#15171c', rim: 0x9ea4ae, metal: 0.25, paint: 'renault2006' },
  mclaren2006: { era: 2006, base: '#c9cfd8', wing: '#c9cfd8', endplate: '#1b1d22', nose: '#c9cfd8', num: '#111111', numStroke: '#ffffff', carbon: '#15171c', rim: 0x9ea4ae, metal: 0.75, paint: 'mclaren' },
  williams2006: { era: 2006, base: '#f4f6fa', wing: '#0b2a6b', endplate: '#0b2a6b', nose: '#0b2a6b', num: '#0b2a6b', numStroke: '#ffffff', carbon: '#15171c', rim: 0xb8bcc6, metal: 0.25, paint: 'williams' },
  honda2006: { era: 2006, base: '#f4f6fa', wing: '#16181d', endplate: '#c8102e', nose: '#f4f6fa', num: '#16181d', numStroke: '#ffffff', carbon: '#15171c', rim: 0x9ea4ae, metal: 0.25, paint: 'none' },
  bmw2006: { era: 2006, base: '#f4f6fa', wing: '#1f4fb8', endplate: '#1f4fb8', nose: '#1f4fb8', num: '#1f4fb8', numStroke: '#ffffff', carbon: '#15171c', rim: 0x9ea4ae, metal: 0.25, paint: 'none' },
  toyota2006: { era: 2006, base: '#f4f6fa', wing: '#c8102e', endplate: '#c8102e', nose: '#f4f6fa', num: '#c8102e', numStroke: '#ffffff', carbon: '#15171c', rim: 0xb8bcc6, metal: 0.25, paint: 'toyota' },
  redbull2006: { era: 2006, base: '#1a2550', wing: '#1a2550', endplate: '#1a2550', nose: '#1a2550', num: '#ffffff', numStroke: '#1a2550', carbon: '#15171c', rim: 0x2a2d33, metal: 0.3, paint: 'redbull' },
  ferrari2008: { era: 2008, base: RED, wing: RED, endplate: RED, nose: RED, num: '#ffffff', numStroke: '#1a1a1a', carbon: '#15171c', rim: 0xc0c4cc, metal: 0.3, paint: 'ferrari' },
  mclaren2008: { era: 2008, base: '#c9cfd8', wing: '#c9cfd8', endplate: '#1b1d22', nose: '#c9cfd8', num: '#111111', numStroke: '#ffffff', carbon: '#15171c', rim: 0x9ea4ae, metal: 0.75, paint: 'mclaren' },
  toyota2008: { era: 2008, base: '#f4f6fa', wing: '#c8102e', endplate: '#c8102e', nose: '#f4f6fa', num: '#c8102e', numStroke: '#ffffff', carbon: '#15171c', rim: 0xb8bcc6, metal: 0.25, paint: 'toyota' },
  tororosso2008: { era: 2008, base: '#1a2550', wing: '#1a2550', endplate: '#1a2550', nose: '#1a2550', num: '#ffffff', numStroke: '#1a2550', carbon: '#15171c', rim: 0x2a2d33, metal: 0.3, paint: 'redbull' },
  // 2011 (mesma forma de 2009-10: asa dianteira larga, traseira alta e estreita; DRS via userData.setDRS)
  mclaren2011: { era: 2011, base: '#cfd5dd', wing: '#cfd5dd', endplate: '#cfd5dd', nose: '#cfd5dd', num: '#111111', numStroke: '#ffffff', carbon: '#15171c', rim: 0x9ea4ae, metal: 0.9, paint: 'mclaren2011' },
  redbull2011: { era: 2011, base: '#1a2550', wing: '#1a2550', endplate: '#1a2550', nose: '#1a2550', num: '#ffffff', numStroke: '#1a2550', carbon: '#15171c', rim: 0x2a2d33, metal: 0.3, paint: 'redbull' },
  ferrari2011: { era: 2011, base: RED, wing: RED, endplate: RED, nose: RED, num: '#ffffff', numStroke: '#1a1a1a', carbon: '#15171c', rim: 0xc0c4cc, metal: 0.3, paint: 'ferrari' },
  mercedes2011: { era: 2011, base: '#c3c9d2', wing: '#c3c9d2', endplate: '#00b2a9', nose: '#c3c9d2', num: '#111111', numStroke: '#ffffff', carbon: '#15171c', rim: 0x2a2d33, metal: 0.8, paint: 'mercedes' },
  renault2011: { era: 2011, base: '#16181d', wing: '#16181d', endplate: '#16181d', nose: '#16181d', num: '#d6a737', numStroke: '#16181d', carbon: '#0e0f12', rim: 0xd6a737, metal: 0.35, paint: 'lotusrenault' },
  sauber2011: { era: 2011, base: '#f4f6fa', wing: '#f4f6fa', endplate: '#1b2a4a', nose: '#f4f6fa', num: '#1b2a4a', numStroke: '#ffffff', carbon: '#15171c', rim: 0x9ea4ae, metal: 0.25, paint: 'sauber' },
  williams2011: { era: 2011, base: '#0b2a6b', wing: '#0b2a6b', endplate: '#0b2a6b', nose: '#f4f6fa', num: '#ffffff', numStroke: '#0b2a6b', carbon: '#15171c', rim: 0xb8bcc6, metal: 0.25, paint: 'williams' },
  haas2020: { era: 2020, base: '#16181d', wing: '#16181d', endplate: '#c8102e', nose: '#16181d', num: '#ffffff', numStroke: '#c8102e', carbon: '#0e0f12', rim: 0x2a2d33, metal: 0.35, paint: 'haas', halo: '#16181d' },
  alphatauri2020: { era: 2020, base: '#f4f6fa', wing: '#0e1a33', endplate: '#0e1a33', nose: '#0e1a33', num: '#0e1a33', numStroke: '#ffffff', carbon: '#15171c', rim: 0x2a2d33, metal: 0.25, paint: 'alphatauri', halo: '#0e1a33' },
  mercedes2020: { era: 2020, base: '#15161a', wing: '#15161a', endplate: '#00b2a9', nose: '#15161a', num: '#ffffff', numStroke: '#00b2a9', carbon: '#0e0f12', rim: 0x2a2d33, metal: 0.4, paint: 'mercedes2020', halo: '#15161a' },
  redbull2020: { era: 2020, base: '#1a2550', wing: '#1a2550', endplate: '#1a2550', nose: '#1a2550', num: '#ffffff', numStroke: '#1a2550', carbon: '#15171c', rim: 0x2a2d33, metal: 0.3, paint: 'redbull', halo: '#1a2550' },
  mclaren2020: { era: 2020, base: '#ff8000', wing: '#16181d', endplate: '#1f6fd0', nose: '#ff8000', num: '#1f6fd0', numStroke: '#ffffff', carbon: '#15171c', rim: 0x2a2d33, metal: 0.25, paint: 'mclaren2020', halo: '#1f6fd0' },
  racingpoint2020: { era: 2020, base: '#f596c8', wing: '#f596c8', endplate: '#1b3d8f', nose: '#f596c8', num: '#ffffff', numStroke: '#1b3d8f', carbon: '#15171c', rim: 0x2a2d33, metal: 0.25, paint: 'racingpoint', halo: '#f596c8' },
  ferrari2020: { era: 2020, base: '#b0101a', wing: '#b0101a', endplate: '#16181d', nose: '#b0101a', num: '#ffffff', numStroke: '#16181d', carbon: '#15171c', rim: 0x2a2d33, metal: 0.3, paint: 'ferrari2020', halo: '#16181d' },
  renault2020: { era: 2020, base: '#f6d200', wing: '#16181d', endplate: '#16181d', nose: '#f6d200', num: '#16181d', numStroke: '#f6d200', carbon: '#0e0f12', rim: 0x2a2d33, metal: 0.25, paint: 'renault2020', halo: '#16181d' },
  mercedes2021: { era: 2021, base: '#141519', wing: '#141519', endplate: '#00b2a9', nose: '#141519', num: '#ffffff', numStroke: '#00b2a9', carbon: '#0e0f12', rim: 0x2a2d33, metal: 0.45, paint: 'mercedes2020', halo: '#141519' },
  redbull2021: { era: 2021, base: '#1b2348', wing: '#1b2348', endplate: '#1b2348', nose: '#1b2348', num: '#ffffff', numStroke: '#d61b2b', carbon: '#15171c', rim: 0x2a2d33, metal: 0.15, paint: 'redbull', halo: '#1b2348' },
  williams2021: { era: 2021, base: '#0c1f4a', wing: '#0c1f4a', endplate: '#00a3e0', nose: '#f4f6fa', num: '#ffffff', numStroke: '#00a3e0', carbon: '#15171c', rim: 0x2a2d33, metal: 0.25, paint: 'williams2021', halo: '#0c1f4a' },
  mclaren2021: { era: 2021, base: '#ff8000', wing: '#16181d', endplate: '#1f6fd0', nose: '#ff8000', num: '#1f6fd0', numStroke: '#ffffff', carbon: '#15171c', rim: 0x2a2d33, metal: 0.25, paint: 'mclaren2020', halo: '#1f6fd0' },
  alpine2021: { era: 2021, base: '#1d5bd6', wing: '#16181d', endplate: '#e8364f', nose: '#1d5bd6', num: '#ffffff', numStroke: '#e8364f', carbon: '#15171c', rim: 0x2a2d33, metal: 0.25, paint: 'racingpoint', halo: '#1d5bd6' },
  astonmartin2021: { era: 2021, base: '#0d5c48', wing: '#0d5c48', endplate: '#c8f526', nose: '#0d5c48', num: '#ffffff', numStroke: '#c8f526', carbon: '#15171c', rim: 0x2a2d33, metal: 0.35, paint: 'none', halo: '#0d5c48' },
  // 1996 (formato da era 2000: bico alto, pneus sulcados; só blocos de cor, sem marcas)
  ligier1996: { era: 2000, base: '#1d4ea3', wing: '#1d4ea3', endplate: '#f4f6fa', nose: '#1d4ea3', num: '#ffffff', numStroke: '#0d2a66', carbon: '#15171c', rim: 0x9ea4ae, metal: 0.25, paint: 'ligier1996' },
  arrows1997: { era: 2000, base: '#f4f6fa', wing: '#f4f6fa', endplate: '#16245c', nose: '#f4f6fa', num: '#16245c', numStroke: '#ffffff', carbon: '#15171c', rim: 0xb8bcc6, metal: 0.2, paint: 'arrows1997' },
  williams1996: { era: 2000, base: '#f4f6fa', wing: '#0b2a6b', endplate: '#0b2a6b', nose: '#0b2a6b', num: '#0b2a6b', numStroke: '#ffffff', carbon: '#15171c', rim: 0xb8bcc6, metal: 0.25, paint: 'williams' },
  ferrari1996: { era: 2000, base: '#d40f14', wing: '#d40f14', endplate: '#d40f14', nose: '#d40f14', num: '#ffffff', numStroke: '#1a1a1a', carbon: '#15171c', rim: 0xc0c4cc, metal: 0.3, paint: 'ferrari' },
  benetton1996: { era: 2000, base: '#6fb6ec', wing: '#6fb6ec', endplate: '#f4f6fa', nose: '#f4f6fa', num: '#16181d', numStroke: '#ffffff', carbon: '#15171c', rim: 0x9ea4ae, metal: 0.25, paint: 'none' },
  mclaren1996: { era: 2000, base: '#f4f6fa', wing: '#d0102a', endplate: '#d0102a', nose: '#d0102a', num: '#16181d', numStroke: '#ffffff', carbon: '#15171c', rim: 0x9ea4ae, metal: 0.25, paint: 'mclaren1996' },
  sauber1996: { era: 2000, base: '#1a2550', wing: '#1a2550', endplate: '#c9a227', nose: '#1a2550', num: '#ffffff', numStroke: '#1a2550', carbon: '#15171c', rim: 0x9ea4ae, metal: 0.3, paint: 'none' },
  brawn2009: { era: 2009, base: '#f3f5f1', wing: '#16181d', endplate: '#f3f5f1', nose: '#16181d', num: '#111111', numStroke: '#ffffff', carbon: '#15171c', rim: 0x2a2d33, metal: 0.25, paint: 'brawn' },
};

const tex = (w, h, draw) => {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const x = c.getContext('2d'); draw(x, w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  t.userData = { c, x, draw }; return t;
};

// ------------------------------------------------------------------ loft de seções superelípticas
// stations: [z, meiaLargura, yBase, yTopo, expoenteTopo] da frente para trás
function loft(stations, M = 32) {
  const zA = stations[0][0], zB = stations[stations.length - 1][0];
  const pos = [], uv = [], idx = [];
  stations.forEach(([z, hw, yb, yt, nTop = 2.6]) => {
    const mid = (yb + yt) / 2, hh = (yt - yb) / 2;
    for (let k = 0; k <= M; k++) {
      const th = -Math.PI / 2 + (2 * Math.PI * k) / M;
      const c = Math.cos(th), s = Math.sin(th);
      const n = s < 0 ? 5 : nTop;
      pos.push(hw * Math.sign(c) * Math.abs(c) ** (2 / n), mid + hh * Math.sign(s) * Math.abs(s) ** (2 / n), z);
      uv.push(k / M, (z - zB) / (zA - zB));
    }
  });
  const R = M + 1;
  for (let i = 0; i < stations.length - 1; i++) for (let k = 0; k < M; k++) {
    const a = i * R + k, b = a + 1, c = a + R, d = c + 1;
    idx.push(a, c, b, b, c, d);
  }
  // tampas
  [0, stations.length - 1].forEach((i) => {
    const [z, , yb, yt] = stations[i];
    const ci = pos.length / 3; pos.push(0, (yb + yt) / 2, z); uv.push(0.5, (z - zB) / (zA - zB));
    for (let k = 0; k < M; k++) idx.push(ci, i * R + k, i * R + k + 1);
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx); g.computeVertexNormals();
  g.userData = { zA, zB };
  return g;
}
// altura do topo da seção em z (interpolação linear entre estações)
function topAt(stations, z) {
  for (let i = 0; i < stations.length - 1; i++) {
    const [z0, , , t0] = stations[i], [z1, , , t1] = stations[i + 1];
    if (z <= z0 && z >= z1) return t0 + (t1 - t0) * ((z0 - z) / (z0 - z1));
  }
  return stations[0][3];
}

// ------------------------------------------------------------------ pintura (canvas no UV do loft)
function painter(x, W, H, zA, zB) {
  const X = (u) => u * W, Y = (z) => (1 - (z - zB) / (zA - zB)) * H;
  const poly = (pts, col) => { x.fillStyle = col; x.beginPath(); pts.forEach(([u, z], i) => (i ? x.lineTo(X(u), Y(z)) : x.moveTo(X(u), Y(z)))); x.closePath(); x.fill(); };
  const sym = (pts, col) => { poly(pts, col); poly(pts.map(([u, z]) => [1 - u, z]), col); };
  const band = (u0, u1, z0, z1, col) => sym([[u0, z0], [u1, z0], [u1, z1], [u0, z1]], col);
  const fill = (col) => { x.fillStyle = col; x.fillRect(0, 0, W, H); };
  return { poly, sym, band, fill, X, Y };
}

function paintBody(L, P, part) {
  P.fill(L.base);
  const s = L.paint;
  if (part === 'body') {
    P.band(0, 0.07, 9, -9, L.carbon); // fundo
    if (s === 'ferrari') {
      // chevron branco ("telhado") nas laterais da tampa do motor
      P.sym([[0.39, -0.42], [0.47, -0.92], [0.47, -1.12], [0.39, -0.66], [0.31, -1.12], [0.31, -0.92]], '#ffffff');
      P.band(0.47, 0.5, 2.45, 2.15, '#ffffff'); // ponta do bico
    } else if (s === 'mclaren') {
      P.band(0.07, 0.30, 2.5, -2.4, '#1b1d22');
      P.band(0.30, 0.32, 2.5, -2.4, '#d61b1b');
      P.band(0.38, 0.5, 2.45, 1.85, '#1b1d22');
    } else if (s === 'williams') {
      P.band(0.07, 0.31, 2.5, -2.4, '#0b2a6b');
      P.band(0.31, 0.345, 2.5, -2.4, '#1c8fd8');
      P.band(0.30, 0.5, 2.45, 1.9, '#0b2a6b');
    } else if (s === 'jordan') {
      P.band(0.07, 0.24, 2.5, -2.4, '#16181d');
      P.band(0.33, 0.5, 2.45, 2.0, '#16181d');
      P.sym([[0.3, 1.9], [0.45, 1.6], [0.3, 1.3]], '#16181d');
    } else if (s === 'honda') {
      P.band(0.07, 0.24, 2.5, -2.4, '#2f9a52');
      P.sym([[0.24, 1.1], [0.36, 0.7], [0.30, -0.2], [0.24, 0.1]], '#e8f1f8');
      P.sym([[0.26, -0.6], [0.40, -1.0], [0.34, -1.6], [0.26, -1.3]], '#2f9a52');
    } else if (s === 'redbull') {
      P.band(0.07, 0.20, 2.5, -2.4, '#d61b2b');
      P.band(0.47, 0.5, 2.45, 2.1, '#f2c400');
      P.sym([[0.30, 0.6], [0.40, 0.6], [0.40, -0.4], [0.30, -0.4]], '#d61b2b');
    } else if (s === 'toyota') {
      P.band(0.07, 0.25, 2.5, -2.4, '#c8102e');
      P.band(0.40, 0.5, 2.45, 1.9, '#c8102e');
    } else if (s === 'mercedes') {
      P.band(0.07, 0.18, 2.5, -2.4, '#1d1f24');
      P.band(0.18, 0.21, 2.5, -2.4, '#00b2a9');
      P.band(0.46, 0.5, 2.45, 2.0, '#00b2a9');
    } else if (s === 'mclaren2011') { // prata cromado + vermelho na tampa do motor e no bico
      P.band(0.07, 0.20, 2.5, -2.4, '#1b1d22');
      P.sym([[0.36, 0.2], [0.47, 0.2], [0.47, -1.5], [0.40, -1.5]], '#e0261c');
      P.band(0.44, 0.5, 2.45, 1.7, '#e0261c');
    } else if (s === 'lotusrenault') {
      P.band(0.20, 0.23, 2.5, -2.4, '#d6a737');
      P.band(0.46, 0.5, 2.45, 1.9, '#d6a737');
    } else if (s === 'sauber') {
      P.band(0.07, 0.26, 2.5, -2.4, '#1b2a4a');
    } else if (s === 'haas') {
      P.band(0.07, 0.20, 2.5, -2.4, '#c8102e');
      P.band(0.20, 0.235, 2.5, -2.4, '#8e939b');
      P.band(0.46, 0.5, 2.45, 1.9, '#c8102e');
    } else if (s === 'alphatauri') {
      P.band(0.07, 0.30, 2.5, -2.4, '#0e1a33');
      P.band(0.42, 0.5, 2.45, 1.8, '#0e1a33');
    } else if (s === 'mercedes2020') {
      P.band(0.18, 0.21, 2.5, -2.4, '#00b2a9');
      P.band(0.46, 0.5, 2.45, 2.0, '#00b2a9');
    } else if (s === 'mclaren2020') {
      P.band(0.07, 0.24, 2.5, -2.4, '#1f6fd0');
      P.band(0.24, 0.27, 2.5, -2.4, '#16181d');
    } else if (s === 'racingpoint') {
      P.band(0.07, 0.22, 2.5, -2.4, '#1b3d8f');
    } else if (s === 'ferrari2020') {
      P.band(0.07, 0.17, 2.5, -2.4, '#16181d');
      P.band(0.47, 0.5, 2.45, 2.15, '#ffffff');
    } else if (s === 'williams2021') {
      P.band(0.07, 0.20, 2.5, -2.4, '#f4f6fa');
      P.band(0.20, 0.24, 2.5, -2.4, '#00a3e0');
    } else if (s === 'renault2020') {
      P.band(0.07, 0.26, 2.5, -2.4, '#16181d');
      P.band(0.44, 0.5, 2.45, 1.7, '#16181d');
    } else if (s === 'brawn') {
      P.band(0.07, 0.22, 2.5, -2.4, '#16181d');
      P.band(0.36, 0.5, 2.45, 1.95, '#16181d');
      P.sym([[0.22, 1.2], [0.30, 1.2], [0.42, -0.9], [0.36, -0.9]], '#c8f526');
      P.sym([[0.31, 1.0], [0.335, 1.0], [0.45, -1.2], [0.43, -1.2]], '#16181d');
    }
  } else { // sidepod (lado de fora em u≈.25)
    P.band(0, 0.06, 9, -9, L.carbon);
    if (s === 'ferrari') {
      P.poly([[0.26, 0.42], [0.42, 0.0], [0.42, -0.18], [0.26, 0.2], [0.10, -0.18], [0.10, 0.0]], '#ffffff');
      if (L.vodafone) P.poly([[0.12, -0.42], [0.40, -0.42], [0.40, -0.95], [0.12, -0.95]], '#ffffff');
      P.poly([[0.40, 0.48], [0.47, 0.48], [0.47, 0.30], [0.40, 0.30]], '#ffd60a'); // "patch" amarelo de combustível
    } else if (s === 'mclaren') { P.band(0.0, 0.30, 1, -2, '#1b1d22'); P.band(0.30, 0.33, 1, -2, '#d61b1b'); }
    else if (s === 'williams') { P.band(0.0, 0.30, 1, -2, '#0b2a6b'); P.band(0.30, 0.35, 1, -2, '#1c8fd8'); }
    else if (s === 'jordan') { P.band(0.0, 0.2, 1, -2, '#16181d'); P.poly([[0.2, 0.5], [0.45, 0.1], [0.2, -0.6]], '#16181d'); }
    else if (s === 'honda') { P.band(0.0, 0.22, 1, -2, '#2f9a52'); P.poly([[0.22, 0.4], [0.40, 0.1], [0.32, -0.5]], '#e8f1f8'); }
    else if (s === 'redbull') { P.band(0.0, 0.18, 1, -2, '#d61b2b'); P.poly([[0.22, 0.3], [0.42, 0.3], [0.42, -0.5], [0.22, -0.5]], '#f2c400'); }
    else if (s === 'toyota') { P.band(0.0, 0.24, 1, -2, '#c8102e'); }
    else if (s === 'mercedes') { P.band(0.0, 0.16, 1, -2, '#1d1f24'); P.band(0.16, 0.20, 1, -2, '#00b2a9'); }
    else if (s === 'mclaren2011') { P.band(0.0, 0.18, 1, -2, '#1b1d22'); P.poly([[0.18, 0.5], [0.45, 0.5], [0.45, -0.7], [0.18, -0.3]], '#e0261c'); }
    else if (s === 'lotusrenault') { P.band(0.20, 0.24, 1, -2, '#d6a737'); }
    else if (s === 'sauber') { P.band(0.0, 0.26, 1, -2, '#1b2a4a'); }
    else if (s === 'haas') { P.band(0.0, 0.20, 1, -2, '#c8102e'); P.band(0.20, 0.24, 1, -2, '#8e939b'); }
    else if (s === 'alphatauri') { P.band(0.0, 0.30, 1, -2, '#0e1a33'); }
    else if (s === 'mercedes2020') { P.band(0.16, 0.20, 1, -2, '#00b2a9'); }
    else if (s === 'mclaren2020') { P.band(0.0, 0.24, 1, -2, '#1f6fd0'); }
    else if (s === 'racingpoint') { P.band(0.0, 0.24, 1, -2, '#1b3d8f'); }
    else if (s === 'ferrari2020') { P.band(0.0, 0.16, 1, -2, '#16181d'); }
    else if (s === 'renault2020') { P.band(0.0, 0.26, 1, -2, '#16181d'); }
    else if (s === 'brawn') {
      P.band(0.0, 0.16, 1, -2, '#16181d');
      P.poly([[0.16, 0.5], [0.26, 0.5], [0.45, -1.4], [0.36, -1.4]], '#c8f526');
      P.poly([[0.30, 0.2], [0.42, 0.2], [0.42, -0.1], [0.30, -0.1]], '#d61b1b');
    }
  }
}

// ------------------------------------------------------------------ capacete
const HELMETS = {
  msc: (x, w, h) => {
    x.fillStyle = '#d8141a'; x.fillRect(0, 0, w, h);
    x.fillStyle = '#ffffff';
    for (let i = 0; i < 9; i++) star(x, (i + 0.5) * w / 9, h * 0.14 + (i % 2) * h * 0.06, h * 0.04);
    x.fillStyle = '#f2f2f2'; x.fillRect(0, h * 0.50, w, h * 0.025);
    x.fillStyle = '#1c2230'; x.fillRect(0, h * 0.62, w, h * 0.38);
  },
  rub: (x, w, h) => {
    x.fillStyle = '#f7f8fb'; x.fillRect(0, 0, w, h);
    x.fillStyle = '#1556c2'; x.fillRect(0, h * 0.36, w, h * 0.14);
    x.fillStyle = '#e02424'; x.fillRect(0, h * 0.50, w, h * 0.035);
    x.fillStyle = '#5fb8ff'; x.fillRect(0, h * 0.30, w, h * 0.035);
    x.fillStyle = '#1a9e4a'; x.beginPath(); x.arc(w * 0.75, h * 0.12, h * 0.07, 0, Math.PI * 2); x.fill();
    x.fillStyle = '#ffd60a'; x.beginPath(); x.arc(w * 0.75, h * 0.12, h * 0.035, 0, Math.PI * 2); x.fill();
    x.fillStyle = '#1c2230'; x.fillRect(0, h * 0.62, w, h * 0.38);
  },
  but: (x, w, h) => {
    x.fillStyle = '#f7f8fb'; x.fillRect(0, 0, w, h);
    x.fillStyle = '#ff5fa8'; x.fillRect(0, h * 0.38, w, h * 0.09);
    x.fillStyle = '#16181d'; x.fillRect(0, h * 0.47, w, h * 0.04);
    x.fillStyle = '#1c2230'; x.fillRect(0, h * 0.62, w, h * 0.38);
  },
};
function star(x, cx, cy, r) {
  x.beginPath();
  for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + (i * Math.PI) / 5, rr = i % 2 ? r * 0.45 : r; x.lineTo(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr); }
  x.closePath(); x.fill();
}

// ------------------------------------------------------------------ peças
const rod = (a, b, r, mat) => {
  const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b);
  const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, A.distanceTo(B), 6), mat);
  m.position.copy(A).add(B).multiplyScalar(0.5);
  m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), B.clone().sub(A).normalize());
  return m;
};

function numberTex(L, n, w = 256, h = 192, bg = null) {
  return tex(w, h, (x) => {
    x.clearRect(0, 0, w, h);
    if (bg) { x.fillStyle = bg; x.fillRect(0, 0, w, h); }
    x.font = `900 ${Math.round(h * 0.82)}px "Segoe UI", Arial`; x.textAlign = 'center'; x.textBaseline = 'middle';
    x.lineWidth = h * 0.08; x.strokeStyle = L.numStroke; x.strokeText(String(n), w / 2, h * 0.54);
    x.fillStyle = L.num; x.fillText(String(n), w / 2, h * 0.54);
  });
}

function sidewallTex(stripe) {
  return tex(256, 256, (x, w, h) => {
    x.clearRect(0, 0, w, h);
    const cx = w / 2, cy = h / 2;
    x.strokeStyle = 'rgba(255,255,255,0.92)'; x.lineCap = 'butt';
    // "letras" brancas genéricas em dois arcos (lê como marca de pneu sem copiar logo)
    x.lineWidth = 15;
    [[-2.6, -0.55], [0.55, 2.6]].forEach(([a0, a1]) => {
      for (let a = a0; a < a1; a += 0.16) { x.beginPath(); x.arc(cx, cy, 104, a, a + 0.11); x.stroke(); }
    });
    if (stripe) { x.strokeStyle = stripe; x.lineWidth = 5; x.beginPath(); x.arc(cx, cy, 90, 0, Math.PI * 2); x.stroke(); }
  });
}

function soft(w = 128) {
  return tex(w, w, (x) => {
    const g = x.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2);
    g.addColorStop(0, 'rgba(235,240,248,0.85)'); g.addColorStop(0.5, 'rgba(220,228,240,0.35)'); g.addColorStop(1, 'rgba(220,228,240,0)');
    x.fillStyle = g; x.fillRect(0, 0, w, w);
  });
}
let SOFT = null;

export function buildPeriodF1Car(opts = {}) {
  const L = typeof opts.livery === 'object' ? opts.livery : (LIVERIES[opts.livery] || LIVERIES.ferrari2000);
  const era = L.era;
  const car = new THREE.Group();
  // fibra de carbono em sarja (twill) + verniz: dá cara de peça real em close
  const carbonTex = tex(128, 128, (x, w, h) => { x.fillStyle = '#0d0e11'; x.fillRect(0, 0, w, h);
    for (let i = 0; i < 16; i++) for (let j = 0; j < 16; j++) { const on = (i + j) % 4 < 2; x.fillStyle = on ? 'rgba(120,128,140,0.30)' : 'rgba(255,255,255,0.05)'; x.fillRect(i * 8, j * 8, on ? 8 : 8, 4); x.fillStyle = on ? 'rgba(255,255,255,0.04)' : 'rgba(120,128,140,0.26)'; x.fillRect(i * 8, j * 8 + 4, 8, 4); } });
  carbonTex.wrapS = carbonTex.wrapT = THREE.RepeatWrapping; carbonTex.repeat.set(10, 10);
  const matCarbon = new THREE.MeshPhysicalMaterial({ color: L.carbon, map: carbonTex, roughness: 0.42, metalness: 0.2, clearcoat: 0.8, clearcoatRoughness: 0.15 });
  const paint = (o) => new THREE.MeshPhysicalMaterial({ roughness: 0.32, metalness: Math.min(L.metal, 0.2), clearcoat: 1.0, clearcoatRoughness: 0.06, ...o });
  const matWing = paint({ color: L.wing });
  const matEnd = paint({ color: L.endplate });
  const matBase = paint({ color: L.base });
  const matDark = new THREE.MeshStandardMaterial({ color: 0x07080b, roughness: 0.7 });

  // ---------- monocoque + tampa do motor (bico alto)
  const ST = era >= 2009
    ? [[2.46, 0.06, 0.30, 0.40, 2.2], [2.05, 0.12, 0.27, 0.50], [1.40, 0.18, 0.22, 0.58], [0.85, 0.25, 0.13, 0.64], [0.40, 0.28, 0.11, 0.62],
      [0.0, 0.29, 0.11, 0.53], [-0.32, 0.25, 0.11, 0.84, 2.2], [-0.95, 0.17, 0.11, 0.76, 2.2], [-1.55, 0.12, 0.12, 0.52], [-2.05, 0.08, 0.15, 0.34], [-2.25, 0.05, 0.17, 0.27]]
    : [[2.42, 0.07, 0.30, 0.39, 2.2], [2.0, 0.11, 0.29, 0.48], [1.40, 0.17, 0.25, 0.56], [0.90, 0.24, 0.14, 0.64], [0.45, 0.27, 0.12, 0.62],
      [0.0, 0.28, 0.12, 0.52], [-0.32, 0.26, 0.12, 0.82, 2.2], [-0.90, 0.22, 0.12, 0.74, 2.4], [-1.50, 0.17, 0.12, 0.54], [-2.0, 0.10, 0.14, 0.36], [-2.22, 0.06, 0.16, 0.28]];
  const ZCUT = opts.splitZ ?? -0.5;
  const parts = [ST];
  if (opts.splittable) { // duas metades: célula de sobrevivência (frente) e motor/câmbio (trás)
    const i = ST.findIndex((r) => r[0] < ZCUT), a = ST[i - 1], b = ST[i], k = (a[0] - ZCUT) / (a[0] - b[0]);
    const mid = a.map((v, j) => (j === 0 ? ZCUT : v + ((b[j] ?? 2.6) - v) * k));
    parts.splice(0, 1, [...ST.slice(0, i), mid], [mid, ...ST.slice(i)]);
  }
  parts.forEach((stp) => {
    const bodyGeo = loft(stp);
    const bodyTex = tex(512, 1024, (x, w, h) => paintBody(L, painter(x, w, h, bodyGeo.userData.zA, bodyGeo.userData.zB), 'body'));
    const body = new THREE.Mesh(bodyGeo, paint({ map: bodyTex, side: THREE.DoubleSide }));
    body.castShadow = true; body.userData.half = stp[0][0] > ZCUT ? 'front' : 'rear'; car.add(body);
  });

  // ---------- sidepods (coke-bottle) com entrada escura
  const POD = era >= 2009
    ? [[0.62, 0.17, 0.11, 0.40, 3], [0.30, 0.21, 0.10, 0.44], [-0.40, 0.20, 0.10, 0.40], [-1.05, 0.11, 0.10, 0.28], [-1.45, 0.05, 0.11, 0.18]]
    : [[0.66, 0.19, 0.10, 0.41, 3], [0.35, 0.24, 0.09, 0.46], [-0.45, 0.23, 0.09, 0.43], [-1.10, 0.13, 0.09, 0.30], [-1.55, 0.05, 0.10, 0.18]];
  const podGeo = loft(POD, 24);
  const podTex = tex(256, 512, (x, w, h) => paintBody(L, painter(x, w, h, podGeo.userData.zA, podGeo.userData.zB), 'pod'));
  const podMat = paint({ map: podTex, side: THREE.DoubleSide });
  const podX = era >= 2009 ? 0.47 : 0.50;
  [1, -1].forEach((sx) => {
    const p = new THREE.Mesh(podGeo, podMat); p.position.x = sx * podX; p.scale.x = sx; p.castShadow = true; car.add(p);
    const inlet = new THREE.Mesh(new THREE.CircleGeometry(1, 20), matDark);
    const [z0, hw, yb, yt] = POD[0];
    inlet.scale.set(hw * 0.82, (yt - yb) * 0.40, 1); inlet.position.set(sx * podX, (yb + yt) / 2 + 0.01, z0 + 0.004); car.add(inlet);
    if (era < 2009) { // chaminés de escape (periscópio)
      const ex = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.045, 0.08, 10), matDark);
      ex.position.set(sx * (podX - 0.02), 0.33, -0.95); car.add(ex);
    }
  });

  // ---------- assoalho
  const floor = new THREE.Mesh(new THREE.BoxGeometry(era >= 2017 ? 1.6 : era >= 2009 ? 1.35 : 1.45, 0.035, 3.3), matCarbon);
  floor.position.set(0, 0.085, -0.35); car.add(floor);
  const diffuser = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.16, 0.25), matCarbon);
  diffuser.position.set(0, 0.16, -2.1); diffuser.rotation.x = -0.35; car.add(diffuser);

  // ---------- cockpit, apoio de cabeça, entrada de ar, T-cam
  const cockpit = new THREE.Mesh(new THREE.CircleGeometry(1, 24), matDark);
  cockpit.scale.set(0.2, 0.40, 1); cockpit.rotation.x = -Math.PI / 2; cockpit.position.set(0, topAt(ST, 0.15) + 0.012, 0.18); car.add(cockpit);
  [-1, 1].forEach((sx) => {
    const pad = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.08, 0.36), matBase); pad.position.set(sx * 0.2, 0.55, -0.02); car.add(pad);
  });
  const inletAir = new THREE.Mesh(new THREE.CircleGeometry(1, 18), matDark);
  inletAir.scale.set(0.10, 0.075, 1); inletAir.position.set(0, 0.75, -0.24); inletAir.rotation.x = -0.25; car.add(inletAir);
  const rollHoop = new THREE.Mesh(new THREE.TorusGeometry(0.12, 0.022, 6, 16, Math.PI), matBase);
  rollHoop.scale.set(1, 0.8, 1); rollHoop.position.set(0, 0.70, -0.25); car.add(rollHoop);
  const tcam = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.045, 0.16), new THREE.MeshStandardMaterial({ color: opts.tcam || 0x16181d, roughness: 0.4 }));
  tcam.position.set(0, (era >= 2009 ? 0.86 : 0.84), -0.42); car.add(tcam);

  // ---------- retrovisores e defletores
  [-1, 1].forEach((sx) => {
    const mx = sx * (era >= 2009 ? 0.40 : 0.43);
    car.add(rod([sx * 0.22, 0.56, 0.52], [mx, 0.62, 0.55], 0.008, matBase));
    const housing = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.065, 0.05), matBase); housing.position.set(mx, 0.63, 0.55); car.add(housing);
    const glass = new THREE.Mesh(new THREE.PlaneGeometry(0.12, 0.05), new THREE.MeshStandardMaterial({ color: 0xcfd8e8, metalness: 1, roughness: 0.05 }));
    glass.position.set(mx, 0.63, 0.524); glass.rotation.y = Math.PI; car.add(glass);
    if (era < 2009) {
      const bb = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.24, 0.42), matCarbon); bb.position.set(sx * 0.42, 0.22, 0.82); car.add(bb);
      const tv = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.18, 0.22), matCarbon); tv.position.set(sx * 0.33, 0.20, 1.05); car.add(tv);
    } else {
      const bb = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.16, 0.30), matCarbon); bb.position.set(sx * 0.36, 0.20, 0.85); car.add(bb);
    }
  });

  // ---------- asa dianteira
  const fw = new THREE.Group(); fw.position.set(0, 0, 2.22);
  const span = era >= 2017 ? 2.0 : era >= 2009 ? 1.80 : 1.52, fwY = era >= 2009 ? 0.085 : 0.11;
  const main = new THREE.Mesh(new THREE.BoxGeometry(span, 0.03, 0.40), matWing); main.position.y = fwY; fw.add(main);
  const half = era >= 2009 ? 0.62 : 0.56;
  [-1, 1].forEach((sx) => {
    const flaps = era >= 2017 ? 4 : era >= 2009 ? 3 : 2;
    for (let f = 0; f < flaps; f++) {
      const fl = new THREE.Mesh(new THREE.BoxGeometry(half, 0.022, 0.16), f === flaps - 1 ? matEnd : matWing);
      fl.position.set(sx * (span / 2 - half / 2 - 0.02), fwY + 0.05 + f * 0.045, -0.12 - f * 0.08); fl.rotation.x = -0.35 - f * 0.12; fw.add(fl);
    }
    const ep = new THREE.Mesh(new THREE.BoxGeometry(0.025, era >= 2009 ? 0.24 : 0.22, 0.52), matEnd);
    ep.position.set(sx * span / 2, fwY + 0.09, -0.06); fw.add(ep);
    fw.add(rod([sx * 0.06, ST[1][2] - 0.02, 0.0 - 0.15], [sx * 0.10, fwY + 0.01, -0.12], 0.012, matCarbon)); // pilares
  });
  car.add(fw);

  // ---------- asa traseira (+ beam wing)
  const rw = new THREE.Group(); rw.position.set(0, 0, -2.05);
  const rSpan = era >= 2017 ? 0.98 : era >= 2009 ? 0.76 : 1.0, top = era >= 2017 ? 1.0 : era >= 2009 ? 1.10 : 0.98, epH = era >= 2017 ? 0.70 : era >= 2009 ? 0.78 : 0.62;
  const endTex = tex(256, 256, (x, w, h) => {
    x.fillStyle = L.endplate; x.fillRect(0, 0, w, h);
    if (L.paint === 'ferrari') { x.fillStyle = '#ffffff'; x.beginPath(); x.moveTo(0, 0); x.lineTo(w, 0); x.lineTo(w, h * 0.28); x.lineTo(w / 2, h * 0.12); x.lineTo(0, h * 0.28); x.fill(); }
    if (L.paint === 'brawn') { x.fillStyle = '#c8f526'; x.fillRect(0, h * 0.62, w, h * 0.12); x.fillStyle = '#16181d'; x.fillRect(0, h * 0.74, w, h * 0.26); }
    if (L.paint === 'arrows1997') { x.fillStyle = '#16245c'; x.fillRect(0, h * 0.58, w, h * 0.16); x.fillStyle = '#d61b1b'; x.fillRect(0, h * 0.74, w, h * 0.035); x.fillStyle = '#16245c'; x.fillRect(w * 0.44, 0, w * 0.12, h * 0.4); }
    if (L.paint === 'ligier1996') { x.fillStyle = '#f4f6fa'; x.fillRect(0, h * 0.62, w, h * 0.1); x.fillStyle = '#1aa3e0'; x.fillRect(0, h * 0.72, w, h * 0.05); }
    if (L.paint === 'mclaren1996') { x.fillStyle = '#d0102a'; x.beginPath(); x.moveTo(0, h * 0.5); x.lineTo(w * 0.6, h * 0.5); x.lineTo(w, h * 0.78); x.lineTo(0, h * 0.78); x.fill(); }
    if (L.paint === 'williams') { x.fillStyle = '#1c8fd8'; x.fillRect(0, h * 0.70, w, h * 0.06); }
    if (L.paint === 'mclaren') { x.fillStyle = '#d61b1b'; x.fillRect(0, h * 0.86, w, h * 0.05); }
    if (L.paint === 'redbull') { x.fillStyle = '#d61b2b'; x.fillRect(0, h * 0.70, w, h * 0.10); }
    if (L.paint === 'honda') { x.fillStyle = '#1f5fa8'; x.fillRect(0, 0, w, h * 0.35); }
    if (L.paint === 'toyota') { x.fillStyle = '#f4f6fa'; x.fillRect(0, h * 0.75, w, h * 0.25); }
    if (L.paint === 'mclaren2011') { x.fillStyle = '#e0261c'; x.fillRect(0, h * 0.70, w, h * 0.12); }
    if (L.paint === 'haas') { x.fillStyle = '#16181d'; x.fillRect(0, h * 0.70, w, h * 0.30); }
    if (L.paint === 'mclaren2020') { x.fillStyle = '#ff8000'; x.fillRect(0, 0, w, h * 0.25); }
    if (L.paint === 'renault2006') { x.fillStyle = '#f6d200'; x.fillRect(0, h * 0.66, w, h * 0.34); x.fillStyle = '#5fb8ff'; x.fillRect(0, h * 0.6, w, h * 0.06); }
    if (L.paint === 'lotusrenault') { x.fillStyle = '#d6a737'; x.fillRect(0, h * 0.72, w, h * 0.05); }
  });
  const endMat = new THREE.MeshStandardMaterial({ map: endTex, roughness: 0.35, metalness: 0.2 });
  const numMats = [];
  [-1, 1].forEach((sx) => {
    const ep = new THREE.Mesh(new THREE.BoxGeometry(0.03, epH, 0.56), endMat);
    ep.position.set(sx * rSpan / 2, top - epH / 2 + 0.06, 0); rw.add(ep);
    const nt = numberTex(L, opts.number ?? 1); numMats.push(nt);
    const np = new THREE.Mesh(new THREE.PlaneGeometry(0.24, 0.18), new THREE.MeshBasicMaterial({ map: nt, transparent: true }));
    np.position.set(sx * (rSpan / 2 + 0.017), top - epH * 0.45, 0); np.rotation.y = sx * Math.PI / 2; rw.add(np);
  });
  const elems = era >= 2009 ? 2 : 3;
  for (let e = 0; e < elems; e++) {
    const el = new THREE.Mesh(new THREE.BoxGeometry(rSpan - 0.02, 0.028, e === 0 ? 0.30 : 0.16), e === elems - 1 ? matEnd : matWing);
    el.position.set(0, top - 0.17 + e * 0.075, 0.08 - e * 0.13); el.rotation.x = 0.18 + e * 0.22; rw.add(el);
    if (e === elems - 1) { el.userData.base = [el.position.y, el.position.z, el.rotation.x]; car.userData.drsFlap = el; }
  }
  // DRS (2011+): setDRS(0..1) abre a aba de cima (fica quase reta, deixando a fenda aberta)
  car.userData.setDRS = (k = 0) => {
    const f = car.userData.drsFlap; if (!f) return; const [y0, z0, r0] = f.userData.base;
    f.rotation.x = r0 - k * 0.62; f.position.y = y0 + k * 0.045; f.position.z = z0 - k * 0.03;
  };
  const beam = new THREE.Mesh(new THREE.BoxGeometry(rSpan * 0.85, 0.025, 0.18), matCarbon); beam.position.set(0, 0.42, 0.05); beam.rotation.x = 0.25; rw.add(beam);
  const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.5, 0.12), matCarbon); pillar.position.set(0, 0.62, 0.1); rw.add(pillar);
  const rainLight = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.07, 0.04), new THREE.MeshStandardMaterial({ color: 0xff1a1a, emissive: 0xff1111, emissiveIntensity: 2.2 }));
  rainLight.position.set(0, 0.26, -0.12); rw.add(rainLight);
  car.add(rw);

  // ---------- número no bico
  const noseNum = numberTex(L, opts.number ?? 1); numMats.push(noseNum);
  const nn = new THREE.Mesh(new THREE.PlaneGeometry(0.17, 0.13), new THREE.MeshBasicMaterial({ map: noseNum, transparent: true }));
  nn.rotation.set(-Math.PI / 2 + 0.16, 0, Math.PI); nn.rotation.order = 'XYZ';
  nn.position.set(0, topAt(ST, 1.75) + 0.012, 1.75); car.add(nn);
  car.userData.setNumber = (n) => {
    if (car.userData.number === n) return; car.userData.number = n;
    numMats.forEach((t) => { const fresh = numberTex(L, n); t.image = fresh.image; t.needsUpdate = true; });
  };
  car.userData.number = opts.number ?? 1;

  // ---------- halo (2018+): arco de titânio em volta do cockpit + pilar central
  if (era >= 2018) {
    const matHalo = new THREE.MeshStandardMaterial({ color: L.halo || L.base, roughness: 0.3, metalness: 0.5 });
    const curve = new THREE.CatmullRomCurve3([[-0.25, 0.58, -0.32], [-0.27, 0.76, -0.08], [-0.20, 0.82, 0.22], [0, 0.835, 0.38], [0.20, 0.82, 0.22], [0.27, 0.76, -0.08], [0.25, 0.58, -0.32]].map((v) => new THREE.Vector3(...v)));
    const halo = new THREE.Group();
    halo.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 48, 0.03, 10, false), matHalo));
    halo.add(rod([0, 0.835, 0.38], [0, topAt(ST, 0.66) - 0.01, 0.66], 0.026, matHalo));
    halo.children.forEach((m) => { m.castShadow = true; });
    car.add(halo); car.userData.halo = halo;
  }

  // ---------- piloto (capacete com pintura + viseira)
  const hDraw = Array.isArray(opts.helmet)
    ? (x, w, h) => { const [b, a1, a2] = opts.helmet; x.fillStyle = b; x.fillRect(0, 0, w, h); x.fillStyle = a1; x.fillRect(0, h * 0.36, w, h * 0.12); x.fillStyle = a2 || a1; x.fillRect(0, h * 0.5, w, h * 0.03); x.fillStyle = '#1c2230'; x.fillRect(0, h * 0.62, w, h * 0.38); }
    : (HELMETS[opts.helmet] || HELMETS.rub);
  const helmet = new THREE.Mesh(new THREE.SphereGeometry(0.17, 24, 18), new THREE.MeshStandardMaterial({ map: tex(256, 128, hDraw), roughness: 0.15, metalness: 0.2 }));
  helmet.rotation.y = -Math.PI / 2; helmet.position.set(0, 0.68, 0.08); car.add(helmet);
  const visor = new THREE.Mesh(new THREE.SphereGeometry(0.176, 20, 8, Math.PI / 2 - 0.8, 1.6, 1.2, 0.38),
    new THREE.MeshStandardMaterial({ color: 0x1c3150, roughness: 0.05, metalness: 0.9, side: THREE.DoubleSide }));
  visor.position.copy(helmet.position); car.add(visor);
  car.userData.helmet = helmet;

  // ---------- rodas (13", sulcadas até 2008, slicks em 2009) + suspensão
  const wheels = [], spokesAll = [], blurs = [];
  const swTex = sidewallTex(opts.tyre !== undefined ? opts.tyre : (era >= 2011 ? '#f2c400' : era >= 2009 ? '#2bd14f' : null)); // 2011 Pirelli: amarelo macio, '#ff7a00' chuva, '#5fb8ff' intermediário
  const matRubber = new THREE.MeshStandardMaterial({ color: 0x1a1c20, roughness: 0.78, metalness: 0.0 });
  const matRim = new THREE.MeshStandardMaterial({ color: L.rim, metalness: 0.85, roughness: 0.25 });
  const matGroove = new THREE.MeshStandardMaterial({ color: 0x0a0b0d, roughness: 0.95 });
  const WC = era >= 2017
    ? [[-0.86, 0.33, 1.48, 0.33, 0.38], [0.86, 0.33, 1.48, 0.33, 0.38], [-0.86, 0.34, -1.46, 0.34, 0.46], [0.86, 0.34, -1.46, 0.34, 0.46]]
    : [[-0.80, 0.33, 1.48, 0.33, 0.30], [0.80, 0.33, 1.48, 0.33, 0.30], [-0.80, 0.34, -1.46, 0.34, 0.38], [0.80, 0.34, -1.46, 0.34, 0.38]];
  WC.forEach(([wx, wy, wz, rad, wid]) => {
    const wg = new THREE.Group();
    // pneu aberto nas pontas (a tampa escondia o aro); a lateral vira um anel de borracha até o aro
    const tire = new THREE.Mesh(new THREE.CylinderGeometry(rad, rad, wid, 36, 1, true), matRubber); tire.rotation.z = Math.PI / 2; wg.add(tire);
    const sideMat = new THREE.MeshStandardMaterial({ color: 0x1b1c20, roughness: 0.9, side: THREE.DoubleSide });
    const barrelMat = new THREE.MeshStandardMaterial({ color: 0x8d929b, metalness: 0.7, roughness: 0.4, side: THREE.DoubleSide });
    [-1, 1].forEach((s) => {
      const side = new THREE.Mesh(new THREE.RingGeometry(rad * 0.55, rad, 40), sideMat); side.rotation.y = s * Math.PI / 2; side.position.x = s * wid / 2; wg.add(side);
      const barrel = new THREE.Mesh(new THREE.CylinderGeometry(rad * 0.55, rad * 0.55, 0.04, 36, 1, true), barrelMat); barrel.rotation.z = Math.PI / 2; barrel.position.x = s * (wid / 2 - 0.02); wg.add(barrel);
    });
    // ombro arredondado
    [-1, 1].forEach((s) => {
      const sh = new THREE.Mesh(new THREE.TorusGeometry(rad - 0.03, 0.03, 8, 36), matRubber); sh.rotation.y = Math.PI / 2; sh.position.x = s * (wid / 2 - 0.02); wg.add(sh);
      const sw = new THREE.Mesh(new THREE.RingGeometry(rad * 0.56, rad * 0.97, 36), new THREE.MeshBasicMaterial({ map: swTex, transparent: true, depthWrite: false, side: THREE.DoubleSide }));
      sw.rotation.y = Math.PI / 2; sw.position.x = s * (wid / 2 + 0.002); wg.add(sw);
      const rimFace = new THREE.Mesh(new THREE.CircleGeometry(rad * 0.55, 28), matRim); rimFace.rotation.y = s * Math.PI / 2; rimFace.position.x = s * (wid / 2 - 0.035); wg.add(rimFace);
      const spokes = new THREE.Group();
      for (let k = 0; k < 6; k++) {
        const sp = new THREE.Mesh(new THREE.BoxGeometry(0.012, rad * 0.46, 0.035), matDark);
        sp.position.y = rad * 0.27; const piv = new THREE.Group(); piv.rotation.x = (k * Math.PI) / 3; piv.add(sp); spokes.add(piv);
      }
      spokes.position.x = s * (wid / 2 - 0.03); wg.add(spokes); spokesAll.push(spokes);
      const nut = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.03, 8), new THREE.MeshStandardMaterial({ color: era >= 2009 ? 0xc8f526 : 0xd4a017, metalness: 0.6, roughness: 0.3 }));
      nut.rotation.z = Math.PI / 2; nut.position.x = s * (wid / 2 - 0.02); wg.add(nut);
      const blur = new THREE.Mesh(new THREE.RingGeometry(rad * 0.15, rad * 0.55, 28), new THREE.MeshBasicMaterial({ color: 0x3a3d44, transparent: true, opacity: 0.55, side: THREE.DoubleSide }));
      blur.rotation.y = Math.PI / 2; blur.position.x = s * (wid / 2 - 0.028); blur.visible = false; wg.add(blur); blurs.push(blur);
    });
    if (era < 2009 || opts.wet) [-0.105, -0.035, 0.035, 0.105].forEach((gx) => {
      const gr = new THREE.Mesh(new THREE.CylinderGeometry(rad * 1.004, rad * 1.004, 0.016, 36), matGroove);
      gr.rotation.z = Math.PI / 2; gr.position.x = gx * (wid / 0.34); wg.add(gr);
    });
    wg.position.set(wx, wy, wz); car.add(wg); wheels.push(wg);
    // braços de suspensão (duplo A) + pushrod
    const sx = Math.sign(wx), inner = wz > 0 ? 0.13 : 0.15, ix = wx - sx * (wid / 2 + 0.03);
    car.add(rod([sx * inner, 0.42, wz + 0.12], [ix, wy + 0.08, wz], 0.011, matCarbon));
    car.add(rod([sx * inner, 0.42, wz - 0.14], [ix, wy + 0.08, wz], 0.011, matCarbon));
    car.add(rod([sx * inner, 0.20, wz + 0.14], [ix, wy - 0.08, wz], 0.011, matCarbon));
    car.add(rod([sx * inner, 0.20, wz - 0.16], [ix, wy - 0.08, wz], 0.011, matCarbon));
    car.add(rod([sx * (inner + 0.02), 0.52, wz - 0.05], [ix, wy - 0.06, wz], 0.009, matCarbon));
  });
  let lastDist = null;
  car.userData.wheels = wheels; // [FL, FR, RL, RR] (escala para pneu furado etc.)
  car.userData.spinWheels = (dist) => {
    const fast = lastDist !== null && Math.abs(dist - lastDist) > 0.35;
    lastDist = dist;
    wheels.forEach((w) => { w.rotation.x = dist / 0.34; });
    spokesAll.forEach((s) => { s.visible = !fast; });
    blurs.forEach((b) => { b.visible = fast; });
  };

  // ---------- spray de chuva (sprites atrás do carro; ligar com car.userData.spray.visible = true)
  SOFT = SOFT || soft();
  const spray = new THREE.Group();
  for (let i = 0; i < 14; i++) {
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: SOFT, transparent: true, depthWrite: false, opacity: 0.5 }));
    sp.userData.k = i; spray.add(sp);
  }
  spray.visible = false; car.add(spray);
  car.userData.spray = spray;
  // ---------- partir ao meio: car.userData.split(k) separa a traseira (motor/câmbio/rodas traseiras) da célula
  if (opts.splittable) {
    const front = new THREE.Group(), rear = new THREE.Group(), box = new THREE.Box3(), c = new THREE.Vector3();
    [...car.children].forEach((o) => {
      if (o === spray) return;
      let h = o.userData.half;
      if (!h) { box.setFromObject(o); box.getCenter(c); h = c.z < ZCUT ? 'rear' : 'front'; }
      (h === 'rear' ? rear : front).add(o);
    });
    car.add(front, rear); car.userData.front = front; car.userData.rear = rear;
    car.userData.split = (k = 0, dz = -2.2, dx = 0.6, rot = 0.9) => {
      rear.position.set(dx * k, 0, dz * k); rear.rotation.set(0, rot * k, 0.25 * k);
    };
  }
  car.userData.updateSpray = (t) => {
    spray.children.forEach((sp) => {
      const k = sp.userData.k, ph = ((t * 2.2 + k * 0.137) % 1);
      const side = k % 2 ? 1 : -1;
      sp.position.set(side * (0.55 + ph * 0.9) * (k % 3 === 0 ? 0.2 : 1), 0.25 + ph * 0.9, -1.7 - ph * 5.5);
      const s = 0.6 + ph * 2.6; sp.scale.set(s, s * 0.7, 1);
      sp.material.opacity = 0.55 * (1 - ph);
    });
  };
  return car;
}

export const PERIOD_LIVERIES = LIVERIES;
