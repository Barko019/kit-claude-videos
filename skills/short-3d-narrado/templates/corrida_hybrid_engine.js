/**
 * Corrida Hybrid 2D+3D Engine (Three.js WebGL2 PBR + Planar Reflections + 2D Bean Characters + F1 Broadcast HUD)
 * Calibrated from reference analysis of "Corrida Animada" (wf8-Bq5qJLQ & Q-d6DKobwdc).
 */
import * as THREE from './vendor/three.module.js';
import { RoomEnvironment } from './vendor/RoomEnvironment.js';
import { Reflector } from './vendor/Reflector.js';
import { GLTFLoader } from './vendor/GLTFLoader.js';

export { THREE, Reflector, GLTFLoader };

export const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
export const lerp = (a, b, t) => a + (b - a) * clamp(t);
export const smootherstep = (t) => {
  const x = clamp(t);
  return x * x * x * (x * (x * 6 - 15) + 10);
};

/**
 * 1. STAGE, PBR ENVIRONMENT, PLANAR REFLECTIONS & WEATHER
 */
export function createCorridaStage({ width = 1080, height = 1920 } = {}) {
  const params = new URLSearchParams(window.location.search);
  const W = Number(params.get('w')) || width;
  const H = Number(params.get('h')) || height;
  const scaleUI = H / 1920;

  document.body.style.cssText = `margin:0;padding:0;overflow:hidden;width:${W}px;height:${H}px;background:#090d16;font-family:'Segoe UI',Inter,Arial,sans-serif;user-select:none;`;

  const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true, powerPreference: 'high-performance' });
  renderer.setSize(W, H);
  renderer.setPixelRatio(1);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.12;
  document.body.appendChild(renderer.domElement);

  const gl = renderer.getContext();
  const dbg = gl.getExtension('WEBGL_debug_renderer_info');
  window.__gpu = dbg ? gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER);

  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(renderer), 0.04).texture;

  const camera = new THREE.PerspectiveCamera(44, W / H, 0.15, 600);
  const sun = new THREE.DirectionalLight(0xffffff, 2.2);
  sun.position.set(18, 32, 22);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.camera.near = 1;
  sun.shadow.camera.far = 140;
  const d = 32;
  sun.shadow.camera.left = -d; sun.shadow.camera.right = d;
  sun.shadow.camera.top = d; sun.shadow.camera.bottom = -d;
  scene.add(sun);

  const hemi = new THREE.HemisphereLight(0x9ec5ff, 0x1b2030, 0.85);
  scene.add(hemi);

  // Inject F1 Broadcast HUD & Subtitle layer
  const hudRoot = buildHUDDOM(W, H, scaleUI);

  function setMood(preset) {
    const moods = {
      day_race: { bg: 0x74a8e8, fog: [0xa8c8ee, 35, 240], sunCol: 0xfff6e5, sunInt: 2.3, hemiSky: 0x9ec8ff, hemiGnd: 0x2c3528, exp: 1.12 },
      rain_storm: { bg: 0x4e5b6e, fog: [0x667488, 18, 135], sunCol: 0xc8d8f0, sunInt: 1.25, hemiSky: 0x8aa0be, hemiGnd: 0x1d2430, exp: 1.02 },
      night_floodlit: { bg: 0x070b18, fog: [0x0c1328, 30, 190], sunCol: 0xeef4ff, sunInt: 2.0, hemiSky: 0x3b68b8, hemiGnd: 0x090c14, exp: 1.18 },
      garage_glossy: { bg: 0xd8dde6, fog: [0xd8dde6, 25, 110], sunCol: 0xffffff, sunInt: 1.9, hemiSky: 0xffffff, hemiGnd: 0x444b58, exp: 1.15 },
      sunset_callback: { bg: 0xd97b54, fog: [0xe89c6c, 22, 170], sunCol: 0xffb265, sunInt: 2.4, hemiSky: 0xffba84, hemiGnd: 0x2d2038, exp: 1.14 },
    };
    const m = moods[preset] || moods.day_race;
    scene.background = new THREE.Color(m.bg);
    scene.fog = new THREE.Fog(m.fog[0], m.fog[1], m.fog[2]);
    sun.color.setHex(m.sunCol);
    sun.intensity = m.sunInt;
    hemi.color.setHex(m.hemiSky);
    hemi.groundColor.setHex(m.hemiGnd);
    renderer.toneMappingExposure = m.exp;
  }
  setMood('day_race');

  function addReflectiveFloor({ width = 120, length = 260, color = 0x252a34, opacity = 0.36, y = 0.0 } = {}) {
    const group = new THREE.Group();
    const refl = new Reflector(new THREE.PlaneGeometry(width, length), {
      clipBias: 0.003,
      textureWidth: Math.round(W * 0.65),
      textureHeight: Math.round(H * 0.65),
      color: 0x778292,
    });
    refl.rotation.x = -Math.PI / 2;
    refl.position.y = y;
    group.add(refl);

    const top = new THREE.Mesh(
      new THREE.PlaneGeometry(width, length),
      new THREE.MeshStandardMaterial({ color, roughness: 0.28, metalness: 0.15, transparent: true, opacity: 1.0 - opacity })
    );
    top.rotation.x = -Math.PI / 2;
    top.position.y = y + 0.004;
    top.receiveShadow = true;
    group.add(top);
    scene.add(group);
    return group;
  }

  function projectToScreen(worldVec3) {
    const v = worldVec3.clone().project(camera);
    return {
      x: (v.x * 0.5 + 0.5) * W,
      y: (-v.y * 0.5 + 0.5) * H,
      visible: v.z >= -1 && v.z <= 1,
    };
  }

  return { W, H, scaleUI, renderer, scene, camera, sun, hemi, hud: hudRoot, setMood, addReflectiveFloor, projectToScreen };
}

/**
 * 2. 2D BEAN-HEAD CHARACTER GENERATOR (Canvas2D -> Crisp Lit Sprite/Mesh in 3D)
 * Exact "Corrida Animada" traits: thick dark ink, warm inner skin rim shading, half-lidded eyes,
 * angled brows, curved nose, authentic suit livery + sponsor badges, stick limbs & ground contact shadow.
 */

// Penteados com volume (correção 10/12/2026: os antigos ficavam como faixa fina dentro da cabeça).
// v = volume acima do crânio, side = altura onde o cabelo encontra a orelha, line = linha do cabelo (dir -> esq, em frações do raio),
// strands/shine = mechas [x0,y0, cx,cy, x1,y1].
const HAIR_VOL = {
  side_part: { v: 0.16, side: 0.06, tuft: 0.025, tn: 11, lean: 0.12,
    line: [[0.9, -0.3], [0.62, -0.5], [0.25, -0.52], [-0.1, -0.56], [-0.42, -0.68], [-0.72, -0.52], [-0.95, -0.2]],
    strands: [[-0.42, -0.68, -0.4, -0.95, -0.25, -1.12], [-0.2, -0.62, 0.2, -0.95, 0.7, -0.85], [0.0, -0.55, 0.45, -0.8, 0.88, -0.55], [-0.62, -0.62, -0.75, -0.9, -0.55, -1.05]],
    shine: [[-0.15, -1.02, 0.15, -1.12, 0.45, -1.0]] },
  swept: { v: 0.3, side: 0.02, tuft: 0.035, tn: 8, lean: 0.35,
    line: [[0.86, -0.4], [0.5, -0.56], [0.1, -0.6], [-0.3, -0.64], [-0.66, -0.55], [-0.94, -0.26]],
    strands: [[-0.6, -0.6, -0.3, -1.05, 0.4, -1.2], [-0.25, -0.6, 0.15, -0.95, 0.75, -0.95], [0.1, -0.58, 0.5, -0.8, 0.9, -0.55]],
    shine: [[-0.3, -1.08, 0.05, -1.25, 0.45, -1.15]] },
  receding: { v: 0.07, side: 0.02, tuft: 0.02, tn: 13,
    line: [[0.88, -0.45], [0.6, -0.7], [0.35, -0.6], [0.15, -0.76], [-0.15, -0.76], [-0.35, -0.6], [-0.6, -0.7], [-0.88, -0.45]],
    strands: [[-0.5, -0.8, -0.3, -0.98, 0.0, -1.03], [0.5, -0.8, 0.3, -0.98, 0.0, -1.03]], shine: [] },
  buzz: { v: 0.035, side: -0.02, alpha: 0.88, ink: 6,
    line: [[0.82, -0.5], [0.45, -0.62], [0, -0.64], [-0.45, -0.62], [-0.82, -0.5]], strands: [], shine: [[-0.4, -0.92, -0.1, -1.0, 0.25, -0.96]] },
  cap: { v: 0.12, side: -0.26, cap: true, line: [[0.6, -0.3], [0, -0.28], [-0.6, -0.3]] },
};
export function createBeanCharacter2D(opts = {}) {
  const {
    skin = '#F2D5B8',
    skinRim = '#D3A982',
    hairColor = '#4A2C18',
    hairStyle = 'swept', // 'swept' | 'senna_wavy' | 'curly' | 'buzz' | 'braids' | 'cap'
    beard = false,
    suitPrimary = '#132968',
    suitSecondary = '#D91E26',
    suitStripe = '#FFFFFF',
    sponsors = ['RED BULL'],
    flag = null, // 'BR' | 'NL' | 'GB' | 'DE' | 'AT' | 'MX' | 'CA'
    heightMeters = 1.75,
    // Semelhança com pessoas reais (traços caricatos, sem copiar foto):
    faceShape = 'oval', // 'oval' | 'jaw' (queixo largo/proeminente) | 'round' | 'long'
    ears = true,
    nose = 'button', // 'button' | 'long'
    brows = 9, // espessura da sobrancelha
    eyeScale = 1, // <1 = olhos mais estreitos
    glasses = false,
    stubble = false,
    chinLine = false, // vinco sob o queixo (queixo proeminente)
  } = opts;

  const cw = 640, ch = 1024;
  const canvas = document.createElement('canvas');
  canvas.width = cw; canvas.height = ch;
  const ctx = canvas.getContext('2d');
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;

  const group = new THREE.Group();
  const aspect = cw / ch;
  const plane = new THREE.Mesh(
    new THREE.PlaneGeometry(heightMeters * aspect, heightMeters),
    new THREE.MeshStandardMaterial({ map: tex, transparent: true, alphaTest: 0.08, roughness: 0.85, metalness: 0.0, side: THREE.DoubleSide })
  );
  plane.position.y = heightMeters * 0.5;
  plane.castShadow = true;
  group.add(plane);

  // Soft ground contact shadow
  const shadow = new THREE.Mesh(
    new THREE.CircleGeometry(heightMeters * 0.22, 24),
    new THREE.MeshBasicMaterial({ color: 0x05070c, transparent: true, opacity: 0.42, depthWrite: false })
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.012;
  group.add(shadow);

  function redraw(state = {}) {
    const {
      expr = 'focused', // 'focused' | 'smirk' | 'shocked' | 'angry' | 'sad' | 'shout' | 'strained' | 'happy'
      blink = false,
      armL = -0.25,
      armR = 0.25,
      walk = 0,
      holdingTrophy = false,
      newspaper = null,
      tears = false,
      bandage = false, // atadura branca na cabeça (hospital)
      cap = null, // cor do boné (ex.: '#d61b1b'), aba para a frente
      talk = 0, // 0..1: abertura da boca falando (lip-sync); >0 substitui a boca da expressão
      viseme = 'a', // 'a' (aberta) | 'o' (redonda) | 'e' (larga) | 'm' (fechada apertada)
    } = state;

    ctx.clearRect(0, 0, cw, ch);
    const ink = '#171114';
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    const cx = cw / 2;
    const headY = 330, headRx = 148, headRy = 154;
    const torsoTop = 478, torsoBot = 760, torsoW = 92;

    // 1. Stick Legs (with optional walk swing)
    const legSwing = Math.sin(walk) * 26;
    ctx.strokeStyle = ink;
    ctx.lineWidth = 15;
    [[-38, legSwing], [38, -legSwing]].forEach(([dx, sw]) => {
      ctx.beginPath();
      ctx.moveTo(cx + dx, torsoBot - 10);
      ctx.lineTo(cx + dx + sw * 0.5, 975);
      ctx.stroke();
      // Bota de corrida com volume (sola, brilho) — antes era só um tracinho
      const fx = cx + dx + sw * 0.5 + 4;
      ctx.save(); ctx.lineWidth = 7;
      ctx.beginPath(); ctx.ellipse(fx, 968, 31, 15, 0, Math.PI, 0); ctx.lineTo(fx + 31, 978); ctx.lineTo(fx - 31, 978); ctx.closePath();
      ctx.fillStyle = '#1b1d24'; ctx.fill(); ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,0.35)'; ctx.beginPath(); ctx.ellipse(fx + 6, 962, 12, 4, -0.2, 0, Math.PI * 2); ctx.fill();
      ctx.restore(); ctx.lineWidth = 15;
    });

    // 2. Stick Arms (behind/beside torso)
    const drawArm = (side, angleRad) => {
      const sx = cx + side * (torsoW - 6);
      const sy = torsoTop + 52;
      const len = 165;
      const ex = sx + Math.sin(angleRad) * len * side * (side < 0 ? -1 : 1);
      const ey = sy + Math.cos(angleRad) * len;
      ctx.strokeStyle = ink;
      ctx.lineWidth = 13;
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.quadraticCurveTo((sx + ex) * 0.5 + side * 14, (sy + ey) * 0.5, ex, ey);
      ctx.stroke();
      // luva arredondada com contorno (cor da luva = opts.glove ou cor secundária do macacão)
      ctx.beginPath(); ctx.arc(ex, ey, 19, 0, Math.PI * 2);
      ctx.fillStyle = opts.glove || suitSecondary; ctx.fill(); ctx.lineWidth = 7; ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,0.4)'; ctx.beginPath(); ctx.arc(ex - 6, ey - 6, 5, 0, Math.PI * 2); ctx.fill();
      return { ex, ey };
    };
    const handL = drawArm(-1, armL);
    const handR = drawArm(1, armR);

    // 3. Capsule Racing Suit Torso
    ctx.save();
    ctx.beginPath();
    ctx.roundRect(cx - torsoW, torsoTop, torsoW * 2, torsoBot - torsoTop, 74);
    ctx.fillStyle = suitPrimary;
    ctx.fill();
    ctx.clip();

    // Chest stripes & belt
    ctx.fillStyle = suitSecondary;
    ctx.fillRect(cx - torsoW, torsoTop + 56, torsoW * 2, 34);
    ctx.fillStyle = suitStripe;
    ctx.fillRect(cx - torsoW, torsoTop + 90, torsoW * 2, 10);
    ctx.fillStyle = '#1b1d24';
    ctx.fillRect(cx - torsoW, torsoBot - 68, torsoW * 2, 26);
    // volume do macacão: sombra nas laterais e embaixo, luz no centro, gola
    { const g = ctx.createLinearGradient(cx - torsoW, 0, cx + torsoW, 0);
      g.addColorStop(0, 'rgba(0,0,0,0.22)'); g.addColorStop(0.3, 'rgba(255,255,255,0.0)'); g.addColorStop(0.45, 'rgba(255,255,255,0.10)'); g.addColorStop(0.75, 'rgba(0,0,0,0.0)'); g.addColorStop(1, 'rgba(0,0,0,0.25)');
      ctx.fillStyle = g; ctx.fillRect(cx - torsoW, torsoTop, torsoW * 2, torsoBot - torsoTop);
      const gb = ctx.createLinearGradient(0, torsoBot - 90, 0, torsoBot); gb.addColorStop(0, 'rgba(0,0,0,0)'); gb.addColorStop(1, 'rgba(0,0,0,0.22)'); ctx.fillStyle = gb; ctx.fillRect(cx - torsoW, torsoBot - 90, torsoW * 2, 90);
      ctx.fillStyle = suitSecondary; ctx.fillRect(cx - 46, torsoTop, 92, 16); }

    // Crisp Vector Sponsor Badges
    ctx.textAlign = 'center';
    sponsors.slice(0, 2).forEach((sp, idx) => {
      const by = torsoTop + 132 + idx * 42;
      ctx.fillStyle = idx === 0 ? '#ffffff' : suitSecondary;
      ctx.fillRect(cx - 58, by - 18, 116, 26);
      ctx.fillStyle = idx === 0 ? '#111520' : '#ffffff';
      ctx.font = '900 16px "Segoe UI", Arial';
      ctx.fillText(sp, cx, by);
    });

    if (flag === 'BR') {
      ctx.fillStyle = '#189e49'; ctx.fillRect(cx - 18, torsoTop + 26, 36, 22);
      ctx.fillStyle = '#ffdf00';
      ctx.beginPath(); ctx.moveTo(cx, torsoTop + 29); ctx.lineTo(cx + 14, torsoTop + 37); ctx.lineTo(cx, torsoTop + 45); ctx.lineTo(cx - 14, torsoTop + 37); ctx.fill();
    } else if (flag === 'DE') {
      [['#111111', 0], ['#dd0000', 1], ['#ffce00', 2]].forEach(([c, i]) => { ctx.fillStyle = c; ctx.fillRect(cx - 18, torsoTop + 26 + i * 7.33, 36, 7.4); });
    } else if (flag === 'AT') {
      [['#ed2939', 0], ['#ffffff', 1], ['#ed2939', 2]].forEach(([c, i]) => { ctx.fillStyle = c; ctx.fillRect(cx - 18, torsoTop + 26 + i * 7.33, 36, 7.4); });
    } else if (flag === 'NL') {
      [['#ae1c28', 0], ['#ffffff', 1], ['#21468b', 2]].forEach(([c, i]) => { ctx.fillStyle = c; ctx.fillRect(cx - 18, torsoTop + 26 + i * 7.33, 36, 7.4); });
    } else if (flag === 'MX') {
      [['#006847', 0], ['#ffffff', 1], ['#ce1126', 2]].forEach(([c, i]) => { ctx.fillStyle = c; ctx.fillRect(cx - 18 + i * 12, torsoTop + 26, 12.2, 22); });
    } else if (flag === 'CA') {
      [['#d52b1e', 0], ['#ffffff', 1], ['#d52b1e', 2]].forEach(([c, i]) => { ctx.fillStyle = c; ctx.fillRect(cx - 18 + [0, 9, 27][i], torsoTop + 26, i === 1 ? 18 : 9, 22); });
      ctx.fillStyle = '#d52b1e'; ctx.beginPath(); ctx.moveTo(cx, torsoTop + 30); ctx.lineTo(cx + 5, torsoTop + 40); ctx.lineTo(cx - 5, torsoTop + 40); ctx.fill();
    } else if (flag === 'GB') { // Union Jack simplificada
      const fx = cx - 18, fy = torsoTop + 26; ctx.fillStyle = '#012169'; ctx.fillRect(fx, fy, 36, 22);
      ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 5; ctx.beginPath(); ctx.moveTo(fx, fy); ctx.lineTo(fx + 36, fy + 22); ctx.moveTo(fx + 36, fy); ctx.lineTo(fx, fy + 22); ctx.stroke();
      ctx.strokeStyle = '#c8102e'; ctx.lineWidth = 2; ctx.stroke();
      ctx.fillStyle = '#ffffff'; ctx.fillRect(fx + 14, fy, 8, 22); ctx.fillRect(fx, fy + 7, 36, 8);
      ctx.fillStyle = '#c8102e'; ctx.fillRect(fx + 15.5, fy, 5, 22); ctx.fillRect(fx, fy + 8.5, 36, 5);
    }
    ctx.restore();

    ctx.strokeStyle = ink;
    ctx.lineWidth = 11;
    ctx.beginPath();
    ctx.roundRect(cx - torsoW, torsoTop, torsoW * 2, torsoBot - torsoTop, 74);
    ctx.stroke();

    // 4. Bean Head with Warm Inner Rim Vignette (Signature Corrida Animada shading!)
    const headPath = () => {
      ctx.beginPath();
      if (faceShape === 'jaw') {
        // crânio oval em cima + mandíbula larga e queixo proeminente embaixo
        ctx.ellipse(cx, headY, headRx * 0.98, headRy, 0, Math.PI, 0);
        ctx.bezierCurveTo(cx + headRx * 1.0, headY + headRy * 0.45, cx + headRx * 0.82, headY + headRy * 0.82, cx + headRx * 0.48, headY + headRy * 1.0);
        ctx.quadraticCurveTo(cx, headY + headRy * 1.16, cx - headRx * 0.48, headY + headRy * 1.0);
        ctx.bezierCurveTo(cx - headRx * 0.82, headY + headRy * 0.82, cx - headRx * 1.0, headY + headRy * 0.45, cx - headRx * 0.98, headY);
        ctx.closePath();
      } else if (faceShape === 'round') ctx.ellipse(cx, headY + 6, headRx * 1.06, headRy * 0.98, 0, 0, Math.PI * 2);
      else if (faceShape === 'long') ctx.ellipse(cx, headY + 4, headRx * 0.9, headRy * 1.05, 0, 0, Math.PI * 2);
      else ctx.ellipse(cx, headY, headRx, headRy, 0, 0, Math.PI * 2);
    };
    if (ears) {
      [-1, 1].forEach((s) => {
        const exr = cx + s * headRx * (faceShape === 'long' ? 0.88 : faceShape === 'round' ? 1.03 : 0.97);
        ctx.fillStyle = skin; ctx.strokeStyle = ink; ctx.lineWidth = 9;
        ctx.beginPath(); ctx.ellipse(exr, headY + 18, 28, 42, s * 0.12, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.lineWidth = 6; ctx.beginPath(); ctx.arc(exr + s * 4, headY + 18, 16, s > 0 ? -1.2 : Math.PI - 1.9, s > 0 ? 1.9 : Math.PI + 1.2); ctx.stroke();
      });
    }
    ctx.save();
    headPath();
    const grad = ctx.createRadialGradient(cx - 18, headY - 12, headRx * 0.25, cx, headY, headRy * 1.02);
    grad.addColorStop(0, skin);
    grad.addColorStop(0.76, skin);
    grad.addColorStop(1, skinRim);
    ctx.fillStyle = grad;
    ctx.fill();

    // Hair styles clipped/drawn cleanly
    ctx.fillStyle = hairColor;
    if (HAIR_VOL[hairStyle]) { /* cabelo com volume: desenhado depois do contorno da cabeça */ } else if (hairStyle === 'swept') {
      ctx.beginPath();
      ctx.moveTo(cx - 155, headY - 25);
      ctx.quadraticCurveTo(cx - 20, headY - 210, cx + 155, headY - 35);
      ctx.quadraticCurveTo(cx + 45, headY - 55, cx - 35, headY - 40);
      ctx.quadraticCurveTo(cx - 105, headY - 65, cx - 155, headY - 25);
      ctx.fill();
      ctx.lineWidth = 9; ctx.strokeStyle = ink; ctx.stroke();
    } else if (hairStyle === 'senna_wavy') {
      ctx.beginPath();
      ctx.moveTo(cx - 152, headY + 12);
      ctx.quadraticCurveTo(cx - 158, headY - 185, cx + 8, headY - 172);
      ctx.quadraticCurveTo(cx + 158, headY - 175, cx + 152, headY + 15);
      ctx.quadraticCurveTo(cx + 115, headY - 82, cx + 22, headY - 76);
      ctx.quadraticCurveTo(cx - 75, headY - 95, cx - 152, headY + 12);
      ctx.fill();
      ctx.lineWidth = 9; ctx.strokeStyle = ink; ctx.stroke();
    } else if (hairStyle === 'curly') {
      for (let a = -2.7; a <= -0.4; a += 0.38) {
        ctx.beginPath();
        ctx.arc(cx + Math.cos(a) * 136, headY + Math.sin(a) * 136, 42, 0, Math.PI * 2);
        ctx.fill(); ctx.lineWidth = 8; ctx.strokeStyle = ink; ctx.stroke();
      }
    } else if (hairStyle === 'buzz') {
      ctx.globalAlpha = 0.35;
      ctx.beginPath();
      ctx.arc(cx, headY - 35, 138, Math.PI, 0);
      ctx.fill();
      ctx.globalAlpha = 1.0;
    } else if (hairStyle === 'side_part') {
      // curto, repartido de lado, entradas leves nas têmporas (Barrichello anos 2000)
      ctx.beginPath();
      ctx.moveTo(cx - headRx * 1.0, headY - 6);
      ctx.bezierCurveTo(cx - headRx * 1.08, headY - headRy * 1.22, cx + headRx * 1.08, headY - headRy * 1.22, cx + headRx * 1.0, headY - 14);
      ctx.quadraticCurveTo(cx + headRx * 0.9, headY - headRy * 0.42, cx + headRx * 0.6, headY - headRy * 0.6);
      ctx.quadraticCurveTo(cx + headRx * 0.15, headY - headRy * 0.74, cx - headRx * 0.32, headY - headRy * 0.62);
      ctx.quadraticCurveTo(cx - headRx * 0.72, headY - headRy * 0.52, cx - headRx * 0.86, headY - headRy * 0.28);
      ctx.quadraticCurveTo(cx - headRx * 0.95, headY - headRy * 0.15, cx - headRx * 1.0, headY - 6);
      ctx.fill(); ctx.lineWidth = 9; ctx.strokeStyle = ink; ctx.stroke();
      ctx.lineWidth = 5; ctx.beginPath(); ctx.moveTo(cx - headRx * 0.42, headY - headRy * 0.66); ctx.quadraticCurveTo(cx - headRx * 0.36, headY - headRy * 0.9, cx - headRx * 0.2, headY - headRy * 1.02); ctx.stroke();
      ctx.lineWidth = 4; ctx.globalAlpha = 0.5;
      [0.05, 0.3, 0.55].forEach((k) => { ctx.beginPath(); ctx.moveTo(cx - headRx * (0.2 - k), headY - headRy * (0.98 - k * 0.2)); ctx.quadraticCurveTo(cx + headRx * (0.15 + k * 0.6), headY - headRy * 0.95, cx + headRx * (0.35 + k * 0.6), headY - headRy * (0.7 - k * 0.1)); ctx.stroke(); });
      ctx.globalAlpha = 1;
    } else if (hairStyle === 'receding') {
      // testa alta com entradas fundas, cabelo bem curto (Barrichello 2009 / hoje)
      ctx.beginPath();
      ctx.moveTo(cx - headRx * 0.99, headY + 6);
      ctx.bezierCurveTo(cx - headRx * 1.06, headY - headRy * 1.2, cx + headRx * 1.06, headY - headRy * 1.2, cx + headRx * 0.99, headY + 2);
      ctx.quadraticCurveTo(cx + headRx * 0.9, headY - headRy * 0.35, cx + headRx * 0.6, headY - headRy * 0.6);
      ctx.quadraticCurveTo(cx + headRx * 0.3, headY - headRy * 0.5, cx + headRx * 0.12, headY - headRy * 0.66);
      ctx.quadraticCurveTo(cx - headRx * 0.05, headY - headRy * 0.6, cx - headRx * 0.15, headY - headRy * 0.66);
      ctx.quadraticCurveTo(cx - headRx * 0.35, headY - headRy * 0.5, cx - headRx * 0.6, headY - headRy * 0.6);
      ctx.quadraticCurveTo(cx - headRx * 0.9, headY - headRy * 0.35, cx - headRx * 0.99, headY + 6);
      ctx.fill(); ctx.lineWidth = 7; ctx.strokeStyle = ink; ctx.stroke();
    } else if (hairStyle === 'fringe') {
      // volume em cima, franja caindo na testa (Schumacher anos 2000)
      ctx.beginPath();
      ctx.moveTo(cx - headRx * 1.0, headY + 4);
      ctx.bezierCurveTo(cx - headRx * 1.14, headY - headRy * 1.32, cx + headRx * 1.14, headY - headRy * 1.32, cx + headRx * 1.0, headY);
      ctx.quadraticCurveTo(cx + headRx * 0.9, headY - headRy * 0.3, cx + headRx * 0.62, headY - headRy * 0.42);
      ctx.quadraticCurveTo(cx + headRx * 0.38, headY - headRy * 0.36, cx + headRx * 0.18, headY - headRy * 0.5);
      ctx.quadraticCurveTo(cx - headRx * 0.02, headY - headRy * 0.32, cx - headRx * 0.22, headY - headRy * 0.48);
      ctx.quadraticCurveTo(cx - headRx * 0.5, headY - headRy * 0.34, cx - headRx * 0.7, headY - headRy * 0.44);
      ctx.quadraticCurveTo(cx - headRx * 0.94, headY - headRy * 0.3, cx - headRx * 1.0, headY + 4);
      ctx.fill(); ctx.lineWidth = 9; ctx.strokeStyle = ink; ctx.stroke();
      ctx.lineWidth = 4; ctx.globalAlpha = 0.5;
      [-0.5, -0.15, 0.25, 0.55].forEach((k) => { ctx.beginPath(); ctx.moveTo(cx + headRx * k, headY - headRy * 1.0); ctx.quadraticCurveTo(cx + headRx * (k + 0.05), headY - headRy * 0.7, cx + headRx * (k + 0.12), headY - headRy * 0.48); ctx.stroke(); });
      ctx.globalAlpha = 1;
    } else if (hairStyle === 'mop70' || hairStyle === 'long_blond') {
      // anos 70: cabelo cheio cobrindo as orelhas (mop70, Lauda 1976) ou liso até o ombro (long_blond, Hunt)
      const low = hairStyle === 'long_blond' ? 1.25 : 0.62;
      ctx.restore(); ctx.save(); // sai do clip da cabeça para o cabelo cair por fora do rosto
      ctx.fillStyle = hairColor;
      ctx.beginPath();
      ctx.moveTo(cx - headRx * 1.12, headY + headRy * low);
      ctx.bezierCurveTo(cx - headRx * 1.32, headY - headRy * 1.38, cx + headRx * 1.32, headY - headRy * 1.38, cx + headRx * 1.12, headY + headRy * low);
      ctx.quadraticCurveTo(cx + headRx * 0.96, headY + headRy * (low - 0.1), cx + headRx * 0.86, headY + headRy * 0.05);
      ctx.quadraticCurveTo(cx + headRx * 0.8, headY - headRy * 0.4, cx + headRx * 0.45, headY - headRy * 0.46);
      ctx.quadraticCurveTo(cx + headRx * 0.1, headY - headRy * 0.3, cx - headRx * 0.2, headY - headRy * 0.5);
      ctx.quadraticCurveTo(cx - headRx * 0.6, headY - headRy * 0.36, cx - headRx * 0.82, headY - headRy * 0.2);
      ctx.quadraticCurveTo(cx - headRx * 0.88, headY + headRy * 0.1, cx - headRx * 0.94, headY + headRy * (low - 0.1));
      ctx.closePath(); ctx.fill(); ctx.lineWidth = 9; ctx.strokeStyle = ink; ctx.stroke();
      ctx.save(); ctx.clip(); // fios só dentro do cabelo
      ctx.lineWidth = 4; ctx.globalAlpha = 0.45;
      [-1, 1].forEach((sd) => [0.95, 1.06].forEach((k) => { ctx.beginPath(); ctx.moveTo(cx + sd * headRx * 0.55, headY - headRy * 1.02); ctx.quadraticCurveTo(cx + sd * headRx * k, headY - headRy * 0.6, cx + sd * headRx * k, headY + headRy * (low - 0.2)); ctx.stroke(); }));
      [-0.3, 0.1, 0.45].forEach((k) => { ctx.beginPath(); ctx.moveTo(cx + headRx * (k - 0.25), headY - headRy * 1.0); ctx.quadraticCurveTo(cx + headRx * k, headY - headRy * 0.8, cx + headRx * (k + 0.1), headY - headRy * 0.55); ctx.stroke(); });
      ctx.globalAlpha = 1; ctx.restore(); headPath(); ctx.clip();
    } else if (hairStyle === 'balding_grey') {
      // calvo em cima, laterais curtas grisalhas
      [-1, 1].forEach((s) => {
        ctx.beginPath();
        ctx.moveTo(cx + s * headRx * 1.0, headY + 30);
        ctx.quadraticCurveTo(cx + s * headRx * 1.04, headY - headRy * 0.6, cx + s * headRx * 0.6, headY - headRy * 0.88);
        ctx.quadraticCurveTo(cx + s * headRx * 0.82, headY - headRy * 0.4, cx + s * headRx * 0.84, headY + 30);
        ctx.closePath(); ctx.fill(); ctx.lineWidth = 6; ctx.strokeStyle = ink; ctx.stroke();
      });
      ctx.fillStyle = 'rgba(255,255,255,0.35)'; ctx.beginPath(); ctx.ellipse(cx - headRx * 0.3, headY - headRy * 0.72, 34, 14, -0.3, 0, Math.PI * 2); ctx.fill();
    }

    if (stubble) {
      ctx.fillStyle = hairColor; ctx.globalAlpha = 0.22;
      ctx.beginPath(); ctx.ellipse(cx, headY + headRy * 0.62, headRx * 0.66, headRy * 0.42, 0, 0, Math.PI); ctx.fill();
      ctx.globalAlpha = 1;
    }
    if (beard) {
      ctx.strokeStyle = hairColor; ctx.lineWidth = 8;
      ctx.beginPath(); ctx.arc(cx, headY + 86, 36, 0.2, Math.PI - 0.2); ctx.stroke();
    }
    ctx.restore();

    // Head thick ink outline
    ctx.strokeStyle = ink;
    ctx.lineWidth = 11;
    headPath();
    ctx.stroke();
    if (HAIR_VOL[hairStyle]) {
      // cabelo com volume por cima do crânio (contorno externo com mechas + linha do cabelo desenhada), mechas e brilho
      const H = HAIR_VOL[hairStyle];
      const kx = faceShape === 'round' ? 1.06 : faceShape === 'long' ? 0.9 : faceShape === 'jaw' ? 0.98 : 1.0;
      const oy = faceShape === 'round' ? 6 : faceShape === 'long' ? 4 : 0;
      const Rx = headRx * kx, Ry = headRy * (faceShape === 'long' ? 1.05 : faceShape === 'round' ? 0.98 : 1), Y0 = headY + oy;
      const P = (fx, fy) => [cx + fx * Rx, Y0 + fy * Ry];
      const shape = () => {
        ctx.beginPath();
        const [sx, sy] = P(-1.03, H.side); ctx.moveTo(sx, sy);
        const N = 48;
        for (let i = 0; i <= N; i++) {
          const a = Math.PI + (Math.PI * i) / N, top = -Math.sin(a);
          const lean = 1 + (H.lean || 0) * Math.cos(a) * -1 * top;
          const tuft = 1 + (H.tuft || 0) * Math.pow(Math.abs(Math.sin(a * (H.tn || 9))), 0.6) * top;
          const r = (1 + H.v * Math.pow(top, 1.4) * lean) * tuft;
          ctx.lineTo(cx + Math.cos(a) * Rx * 1.03 * (1 + H.v * 0.25 * top), Y0 + Math.sin(a) * Ry * r);
        }
        const [ex, ey] = P(1.03, H.side); ctx.lineTo(ex, ey);
        const pts = [[1.03, H.side], ...H.line, [-1.03, H.side]].map(([a, b]) => P(a, b));
        for (let i = 1; i < pts.length - 1; i++) {
          const mx = (pts[i][0] + pts[i + 1][0]) / 2, my = (pts[i][1] + pts[i + 1][1]) / 2;
          ctx.quadraticCurveTo(pts[i][0], pts[i][1], mx, my);
        }
        ctx.closePath();
      };
      ctx.save();
      if (H.cap) {
        ctx.fillStyle = hairColor; shape(); ctx.fill(); ctx.strokeStyle = ink; ctx.lineWidth = 9; ctx.stroke();
        const [bx, by] = P(0, H.side + 0.02);
        ctx.beginPath(); ctx.ellipse(bx + Rx * 0.12, by, Rx * 1.08, 24, 0.04, 0, Math.PI); ctx.fill(); ctx.stroke();
        ctx.fillStyle = 'rgba(255,255,255,0.85)'; ctx.beginPath(); ctx.arc(cx, Y0 - Ry * 0.62, 20, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,0.18)'; ctx.beginPath(); ctx.ellipse(cx - Rx * 0.4, Y0 - Ry * 0.95, 42, 16, -0.4, 0, Math.PI * 2); ctx.fill();
      } else {
        ctx.globalAlpha = H.alpha || 1;
        ctx.fillStyle = hairColor; shape(); ctx.fill();
        ctx.globalAlpha = 1;
        ctx.save(); shape(); ctx.clip();
        // sombra embaixo (perto da testa) e brilho em cima
        const g = ctx.createLinearGradient(0, Y0 - Ry * 1.3, 0, Y0 - Ry * 0.3);
        g.addColorStop(0, 'rgba(255,255,255,0.16)'); g.addColorStop(0.55, 'rgba(255,255,255,0)'); g.addColorStop(1, 'rgba(0,0,0,0.28)');
        ctx.fillStyle = g; ctx.fillRect(cx - Rx * 1.4, Y0 - Ry * 1.6, Rx * 2.8, Ry * 1.8);
        ctx.strokeStyle = 'rgba(0,0,0,0.32)'; ctx.lineWidth = 4; ctx.lineCap = 'round';
        (H.strands || []).forEach(([a, b, c, d, e, f]) => { const p0 = P(a, b), p1 = P(c, d), p2 = P(e, f); ctx.beginPath(); ctx.moveTo(...p0); ctx.quadraticCurveTo(...p1, ...p2); ctx.stroke(); });
        ctx.strokeStyle = 'rgba(255,255,255,0.22)'; ctx.lineWidth = 5;
        (H.shine || []).forEach(([a, b, c, d, e, f]) => { const p0 = P(a, b), p1 = P(c, d), p2 = P(e, f); ctx.beginPath(); ctx.moveTo(...p0); ctx.quadraticCurveTo(...p1, ...p2); ctx.stroke(); });
        ctx.restore();
        ctx.strokeStyle = ink; ctx.lineWidth = H.ink || 9; ctx.lineJoin = 'round'; shape(); ctx.stroke();
      }
      ctx.restore();
    }
    if (chinLine) {
      ctx.lineWidth = 6; ctx.beginPath(); ctx.arc(cx, headY + headRy * 0.98, 26, Math.PI + 0.6, -0.6); ctx.stroke();
    }
    if (bandage) { // faixa de atadura na testa e no alto da cabeça
      ctx.save(); headPath(); ctx.clip();
      ctx.fillStyle = '#f4f5f2'; ctx.fillRect(cx - headRx * 1.2, headY - headRy * 0.62, headRx * 2.4, headRy * 0.36);
      ctx.save(); ctx.translate(cx, headY - headRy * 0.75); ctx.rotate(-0.5); ctx.fillRect(-headRx * 1.3, -headRy * 0.12, headRx * 2.6, headRy * 0.24); ctx.restore();
      ctx.strokeStyle = 'rgba(150,150,150,0.55)'; ctx.lineWidth = 4;
      [-0.52, -0.4, -0.3].forEach((k) => { ctx.beginPath(); ctx.moveTo(cx - headRx * 1.2, headY + headRy * k); ctx.lineTo(cx + headRx * 1.2, headY + headRy * (k - 0.06)); ctx.stroke(); });
      ctx.restore();
      ctx.strokeStyle = ink; ctx.lineWidth = 7; ctx.beginPath(); ctx.moveTo(cx - headRx * 0.99, headY - headRy * 0.26); ctx.quadraticCurveTo(cx, headY - headRy * 0.32, cx + headRx * 0.99, headY - headRy * 0.32); ctx.stroke();
    }
    if (cap) { // boné com aba para a frente
      ctx.fillStyle = cap; ctx.strokeStyle = ink; ctx.lineWidth = 9;
      ctx.beginPath(); ctx.moveTo(cx - headRx * 1.02, headY - headRy * 0.28);
      ctx.bezierCurveTo(cx - headRx * 1.06, headY - headRy * 1.3, cx + headRx * 1.06, headY - headRy * 1.3, cx + headRx * 1.02, headY - headRy * 0.28);
      ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.ellipse(cx, headY - headRy * 0.28, headRx * 1.12, 26, 0, 0, Math.PI); ctx.fill(); ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,0.22)'; ctx.beginPath(); ctx.ellipse(cx - headRx * 0.35, headY - headRy * 0.85, 40, 16, -0.4, 0, Math.PI * 2); ctx.fill();
    }

    // 5. Eyes, Brows, Nose & Mouth
    const eyeY = headY + 8, eyeDX = 42;
    [-1, 1].forEach((s) => {
      const ex = cx + s * eyeDX;
      if (blink || expr === 'strained' || expr === 'happy') {
        ctx.lineWidth = 8;
        ctx.beginPath();
        if (expr === 'strained') {
          ctx.moveTo(ex - 18 * s, eyeY - 10); ctx.lineTo(ex + 14 * s, eyeY + 2); ctx.lineTo(ex - 18 * s, eyeY + 14);
        } else {
          ctx.arc(ex, eyeY + 4, 18, Math.PI, 0, expr !== 'happy');
        }
        ctx.stroke();
      } else {
        ctx.fillStyle = '#ffffff';
        ctx.beginPath(); ctx.ellipse(ex, eyeY, 24, 26 * eyeScale, 0, 0, Math.PI * 2); ctx.fill();
        ctx.lineWidth = 7; ctx.stroke();
        // Pupil
        ctx.fillStyle = ink;
        ctx.beginPath(); ctx.arc(ex + (expr === 'smirk' ? 4 : 0), eyeY + 3, expr === 'shocked' ? 6 : 8, 0, Math.PI * 2); ctx.fill();
        // Half-lidded upper eyelid (unless shocked)
        if (expr !== 'shocked') {
          ctx.fillStyle = skin;
          ctx.beginPath(); ctx.ellipse(ex, eyeY - 13, 23, 11, 0, Math.PI, 0, true); ctx.fill();
          ctx.beginPath(); ctx.moveTo(ex - 23, eyeY - 6); ctx.lineTo(ex + 23, eyeY - 6); ctx.lineWidth = 6; ctx.stroke();
        }
      }

      // Eyebrow
      ctx.lineWidth = brows;
      ctx.beginPath();
      const tilt = expr === 'angry' ? -12 : (expr === 'sad' || expr === 'shocked' ? 14 : 4); // + = ponta de dentro sobe (triste/susto); - = desce (bravo)
      ctx.moveTo(ex - 26 * s, eyeY - 36 - tilt * 0.4);
      ctx.lineTo(ex + 22 * s, eyeY - 36 + tilt);
      ctx.stroke();
    });

    // Curved nose
    ctx.lineWidth = 7;
    ctx.beginPath();
    if (nose === 'long') {
      ctx.moveTo(cx - 4, eyeY + 4); ctx.quadraticCurveTo(cx + 10, eyeY + 30, cx + 16, eyeY + 44);
      ctx.quadraticCurveTo(cx + 6, eyeY + 54, cx - 10, eyeY + 46);
    } else ctx.arc(cx, headY + 34, 11, -0.3, Math.PI + 0.3);
    ctx.stroke();
    if (glasses) {
      ctx.lineWidth = 7; ctx.strokeStyle = '#2a2d36';
      [-1, 1].forEach((s) => { ctx.beginPath(); ctx.roundRect(cx + s * eyeDX - 34, eyeY - 26, 68, 50, 16); ctx.stroke(); });
      ctx.beginPath(); ctx.moveTo(cx - eyeDX + 34, eyeY - 4); ctx.quadraticCurveTo(cx, eyeY - 14, cx + eyeDX - 34, eyeY - 4); ctx.stroke();
      ctx.strokeStyle = ink;
    }

    // Mouth
    const my = headY + 76;
    ctx.lineWidth = 8;
    ctx.beginPath();
    if (talk > 0.04 || viseme === 'm' && talk > 0) {
      // Boca falando: formato pelo visema, altura pela abertura (lip-sync com a narração)
      const op = Math.min(1, talk);
      const wv = viseme === 'o' ? 15 + 4 * op : viseme === 'e' ? 30 - 2 * op : 24 - 3 * op;
      const hv = viseme === 'm' ? 3 : (viseme === 'e' ? 5 + 14 * op : 6 + 24 * op);
      const yy = my + 4 + hv * 0.35;
      ctx.fillStyle = '#3a0d12';
      ctx.ellipse(cx, yy, wv, hv, 0, 0, Math.PI * 2); ctx.fill();
      if (hv > 9) {
        ctx.save(); ctx.clip();
        ctx.fillStyle = '#ffffff'; ctx.fillRect(cx - wv, yy - hv, wv * 2, Math.min(7, hv * 0.32)); // dentes de cima
        ctx.fillStyle = '#d9576a'; ctx.beginPath(); ctx.ellipse(cx, yy + hv * 0.75, wv * 0.7, hv * 0.45, 0, 0, Math.PI * 2); ctx.fill(); // língua
        ctx.restore();
      }
      ctx.beginPath(); ctx.ellipse(cx, yy, wv, hv, 0, 0, Math.PI * 2); ctx.lineWidth = 7; ctx.stroke();
    } else if (expr === 'smirk' || expr === 'focused') {
      ctx.moveTo(cx - 22, my + 2); ctx.quadraticCurveTo(cx + 4, my + 16, cx + 28, my - 6); ctx.stroke();
    } else if (expr === 'sad') {
      ctx.moveTo(cx - 28, my + 6);
      ctx.bezierCurveTo(cx - 10, my - 8, cx + 10, my + 16, cx + 28, my + 2);
      ctx.stroke();
    } else if (expr === 'happy') { // sorriso aberto (antes caía no 'else' e virava cara triste)
      ctx.fillStyle = '#3a0d12';
      ctx.moveTo(cx - 30, my - 2); ctx.quadraticCurveTo(cx, my + 34, cx + 30, my - 2); ctx.closePath();
      ctx.fill(); ctx.stroke();
    } else if (expr === 'shocked' || expr === 'shout') {
      ctx.fillStyle = '#3a0d12';
      ctx.ellipse(cx, my + 6, expr === 'shout' ? 28 : 18, expr === 'shout' ? 22 : 18, 0, 0, Math.PI * 2);
      ctx.fill(); ctx.stroke();
    } else {
      ctx.moveTo(cx - 24, my + 8); ctx.quadraticCurveTo(cx, my - 8, cx + 24, my + 8); ctx.stroke();
    }

    // Optional tears (emotional podium / sad beats): two blue drops running from the eyes
    if (tears) {
      [-1, 1].forEach((s) => {
        const tx = cx + s * (eyeDX + 6);
        ctx.fillStyle = '#6ec8ff'; ctx.strokeStyle = ink; ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(tx, eyeY + 22);
        ctx.quadraticCurveTo(tx + 13, eyeY + 48, tx, eyeY + 58);
        ctx.quadraticCurveTo(tx - 13, eyeY + 48, tx, eyeY + 22);
        ctx.fill(); ctx.stroke();
      });
    }

    // Optional newspaper held overhead ("LE MONDE DU SPORT: SENNA!")
    if (newspaper) {
      ctx.save();
      ctx.translate(cx, 96);
      ctx.rotate(-0.04);
      ctx.fillStyle = '#f5f1e6';
      ctx.strokeStyle = ink; ctx.lineWidth = 6;
      ctx.fillRect(-195, -78, 390, 145);
      ctx.strokeRect(-195, -78, 390, 145);
      ctx.fillStyle = ink;
      ctx.font = '700 18px Georgia, serif'; ctx.textAlign = 'center';
      ctx.fillText(newspaper.top || 'EXTRA • FÓRMULA 1', 0, -48);
      ctx.font = '900 52px Georgia, serif';
      ctx.fillText(newspaper.headline || 'HISTÓRICO!', 0, 12);
      ctx.font = '600 19px "Segoe UI", sans-serif';
      ctx.fillText(newspaper.sub || '', 0, 46);
      ctx.restore();
    }

    tex.needsUpdate = true;
  }

  redraw({});
  return { group, plane, redraw };
}

/**
 * 3. DETAILED MULTI-PART PBR F1 CAR BUILDER (No boxy primitives!)
 */
export function buildDetailedF1Car(opts = {}) {
  const {
    bodyColor = 0xd91e26,
    secondaryColor = 0xffffff,
    wingColor = 0x161922,
    helmetColor = 0xffdd00,
    tireRingColor = 0xffdd00,
    grooved = false,
  } = opts;

  const car = new THREE.Group();
  const matBody = new THREE.MeshStandardMaterial({ color: bodyColor, metalness: 0.35, roughness: 0.22 });
  const matSec = new THREE.MeshStandardMaterial({ color: secondaryColor, metalness: 0.25, roughness: 0.26 });
  const matCarbon = new THREE.MeshStandardMaterial({ color: wingColor, metalness: 0.2, roughness: 0.55 });
  const matRubber = new THREE.MeshStandardMaterial({ color: 0x14161b, roughness: 0.82, metalness: 0.04 });
  const matRim = new THREE.MeshStandardMaterial({ color: 0x9aa2b2, metalness: 0.85, roughness: 0.22 });

  // Floor plank
  const floor = new THREE.Mesh(new THREE.BoxGeometry(1.72, 0.05, 4.45), matCarbon);
  floor.position.set(0, 0.10, 0);
  floor.castShadow = true;
  car.add(floor);

  // Tapered monocoque & nose (+Z forward)
  const nosePts = [
    new THREE.Vector2(0.01, 2.48),
    new THREE.Vector2(0.15, 2.35),
    new THREE.Vector2(0.28, 1.35),
    new THREE.Vector2(0.42, 0.20),
    new THREE.Vector2(0.46, -1.15),
    new THREE.Vector2(0.22, -2.05),
    new THREE.Vector2(0.01, -2.15),
  ];
  const bodyGeo = new THREE.LatheGeometry(nosePts.map(p => new THREE.Vector2(p.x, p.y)), 20);
  bodyGeo.rotateX(Math.PI / 2);
  bodyGeo.scale(1.18, 0.72, 1.0);
  const body = new THREE.Mesh(bodyGeo, matBody);
  body.position.y = 0.38;
  body.castShadow = true;
  car.add(body);

  // Sculpted sidepods + airbox
  [-0.56, 0.56].forEach((sx) => {
    const sp = new THREE.Mesh(new THREE.CapsuleGeometry(0.24, 1.35, 8, 16), matSec);
    sp.rotation.x = Math.PI / 2;
    sp.scale.set(1.15, 1.0, 0.82);
    sp.position.set(sx, 0.34, -0.22);
    sp.castShadow = true;
    car.add(sp);
  });

  const airbox = new THREE.Mesh(new THREE.ConeGeometry(0.24, 1.15, 16), matSec);
  airbox.rotation.x = Math.PI / 2.15;
  airbox.position.set(0, 0.68, -0.72);
  car.add(airbox);

  // Driver Helmet + Forward (+Z) Visor
  const helmet = new THREE.Mesh(new THREE.SphereGeometry(0.19, 18, 16), new THREE.MeshStandardMaterial({ color: helmetColor, roughness: 0.18, metalness: 0.25 }));
  helmet.position.set(0, 0.70, 0.08);
  car.add(helmet);
  // Curved visor band hugging the helmet front (+Z): reads as a visor, not a black "censor bar"
  const visor = new THREE.Mesh(
    new THREE.SphereGeometry(0.197, 20, 8, Math.PI / 2 - 0.85, 1.7, 1.18, 0.42),
    new THREE.MeshStandardMaterial({ color: 0x1c3150, roughness: 0.06, metalness: 0.9, side: THREE.DoubleSide })
  );
  visor.position.set(0, 0.70, 0.08);
  car.add(visor);

  // Multi-element Front Wing (+Z) & Rear Wing (-Z)
  const fw = new THREE.Group();
  const fwMain = new THREE.Mesh(new THREE.BoxGeometry(1.78, 0.045, 0.36), matSec);
  const fwFlap = new THREE.Mesh(new THREE.BoxGeometry(1.74, 0.035, 0.22), matBody);
  fwFlap.position.set(0, 0.06, -0.08);
  fwFlap.rotation.x = -0.18;
  fw.add(fwMain, fwFlap);
  [-0.89, 0.89].forEach((ex) => {
    const ep = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.24, 0.44), matBody);
    ep.position.set(ex, 0.09, -0.02);
    fw.add(ep);
  });
  fw.position.set(0, 0.13, 2.25);
  car.add(fw);

  const rw = new THREE.Group();
  const rwMain = new THREE.Mesh(new THREE.BoxGeometry(1.06, 0.05, 0.34), matSec);
  rwMain.position.y = 0.86;
  const rwUpper = new THREE.Mesh(new THREE.BoxGeometry(1.06, 0.14, 0.05), matBody);
  rwUpper.position.set(0, 0.95, -0.14);
  [-0.54, 0.54].forEach((ex) => {
    const ep = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.52, 0.46), matCarbon);
    ep.position.set(ex, 0.72, -0.02);
    rw.add(ep);
  });
  // Blinking red FIA rain light
  const rainLight = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.09, 0.05), new THREE.MeshStandardMaterial({ color: 0xff1a1a, emissive: 0xff1111, emissiveIntensity: 2.2 }));
  rainLight.position.set(0, 0.28, -0.22);
  rw.add(rwMain, rwUpper, rainLight);
  rw.position.set(0, 0, -2.02);
  car.add(rw);

  // 4 Detailed Wheels + Wishbone Suspension Arms
  const wheels = [];
  const wheelCoords = [
    [-0.84, 0.34, 1.48, 0.34, 0.34],
    [0.84, 0.34, 1.48, 0.34, 0.34],
    [-0.86, 0.35, -1.46, 0.35, 0.42],
    [0.86, 0.35, -1.46, 0.35, 0.42],
  ];
  wheelCoords.forEach(([wx, wy, wz, rad, wid]) => {
    const wg = new THREE.Group();
    const tire = new THREE.Mesh(new THREE.CylinderGeometry(rad, rad, wid, 28), matRubber);
    tire.rotation.z = Math.PI / 2;
    tire.castShadow = true;
    const rim = new THREE.Mesh(new THREE.CylinderGeometry(rad * 0.56, rad * 0.56, wid * 1.02, 18), matRim);
    rim.rotation.z = Math.PI / 2;
    wg.add(tire, rim);

    // Sidewall compound ring (Yellow/Red/White)
    [-1, 1].forEach((s) => {
      const ring = new THREE.Mesh(
        new THREE.RingGeometry(rad * 0.66, rad * 0.76, 28),
        new THREE.MeshBasicMaterial({ color: tireRingColor, side: THREE.DoubleSide })
      );
      ring.rotation.y = Math.PI / 2;
      ring.position.x = s * (wid * 0.505);
      wg.add(ring);
    });

    if (grooved) {
      [-0.10, -0.033, 0.033, 0.10].forEach((gx) => {
        const gr = new THREE.Mesh(new THREE.CylinderGeometry(rad * 1.003, rad * 1.003, 0.018, 28), matCarbon);
        gr.rotation.z = Math.PI / 2;
        gr.position.x = gx;
        wg.add(gr);
      });
    }
    wg.position.set(wx, wy, wz);
    car.add(wg);
    wheels.push(wg);

    // Carbon suspension wishbone
    const arm = new THREE.Mesh(new THREE.BoxGeometry(Math.abs(wx) * 0.85, 0.03, 0.06), matCarbon);
    arm.position.set(wx * 0.48, wy + 0.02, wz);
    car.add(arm);
  });

  car.userData.spinWheels = (dist) => {
    wheels.forEach((w) => { w.rotation.x = dist / 0.34; });
  };
  return car;
}

/**
 * 4. F1 BROADCAST HUD & KEYWORD-COLORED SUBTITLE OVERLAYS (HTML/CSS)
 */
function buildHUDDOM(W, H, s) {
  const style = document.createElement('style');
  style.textContent = `
    .ca-hud { position:absolute; inset:0; pointer-events:none; overflow:hidden; }
    .ca-header { position:absolute; top:${Math.round(135 * s)}px; left:50%; transform:translateX(-50%) skewX(-10deg);
      background:linear-gradient(180deg,#101930,#090e1c); border-bottom:${Math.round(6 * s)}px solid #e42024;
      padding:${Math.round(14 * s)}px ${Math.round(42 * s)}px; box-shadow:0 12px 30px rgba(0,0,0,0.55); text-align:center; display:none; }
    .ca-header-top { font-size:${Math.round(25 * s)}px; font-weight:700; color:#cbd6ea; letter-spacing:1.5px; text-transform:uppercase; transform:skewX(10deg); }
    .ca-header-big { font-size:${Math.round(52 * s)}px; font-weight:900; color:#ffffff; letter-spacing:1px; text-transform:uppercase; transform:skewX(10deg); line-height:1.08; }
    .ca-radio { position:absolute; top:${Math.round(170 * s)}px; left:${Math.round(72 * s)}px; right:${Math.round(72 * s)}px;
      background:rgba(10,15,26,0.92); border-left:${Math.round(9 * s)}px solid #e42024; border-radius:${Math.round(10 * s)}px;
      padding:${Math.round(20 * s)}px ${Math.round(28 * s)}px; box-shadow:0 14px 32px rgba(0,0,0,0.6); display:none; }
    .ca-radio-who { font-size:${Math.round(26 * s)}px; font-weight:800; color:#ffd60a; text-transform:uppercase; margin-bottom:${Math.round(8 * s)}px; }
    .ca-radio-msg { font-size:${Math.round(38 * s)}px; font-weight:900; color:#ffffff; line-height:1.18; }
    .ca-wave { display:flex; align-items:flex-end; gap:${Math.round(5 * s)}px; height:${Math.round(32 * s)}px; margin-top:${Math.round(12 * s)}px; justify-content:flex-end; }
    .ca-wave span { width:${Math.round(6 * s)}px; background:#ffd60a; border-radius:3px; }
    .ca-gearbox { position:absolute; top:${Math.round(135 * s)}px; left:50%; transform:translateX(-50%);
      background:rgba(12,16,24,0.92); border-radius:${Math.round(14 * s)}px; padding:${Math.round(14 * s)}px ${Math.round(28 * s)}px;
      text-align:center; box-shadow:0 12px 28px rgba(0,0,0,0.55); display:none; }
    .ca-gears-row { display:flex; gap:${Math.round(18 * s)}px; margin-top:${Math.round(6 * s)}px; align-items:center; justify-content:center; }
    .ca-gear { position:relative; font-size:${Math.round(42 * s)}px; font-weight:900; color:#dfe6f2; padding:${Math.round(4 * s)}px ${Math.round(14 * s)}px; border-radius:${Math.round(8 * s)}px; }
    .ca-gear.active { background:#ffd60a; color:#11151e; }
    .ca-gear.dead { color:#667085; }
    .ca-gear.dead::after { content:'✕'; position:absolute; inset:0; color:#ff2626; font-size:${Math.round(48 * s)}px; line-height:1.1; font-weight:900; }
    .ca-pos { position:absolute; top:${Math.round(140 * s)}px; right:${Math.round(70 * s)}px; background:rgba(11,16,28,0.92);
      border-radius:${Math.round(14 * s)}px; padding:${Math.round(12 * s)}px ${Math.round(24 * s)}px; text-align:center; display:none; }
    .ca-caption { position:absolute; left:${Math.round(64 * s)}px; right:${Math.round(64 * s)}px; top:${Math.round(H * 0.745)}px;
      text-align:center; font-size:${Math.round(62 * s)}px; font-weight:900; color:#ffffff; text-transform:uppercase; letter-spacing:0.5px;
      -webkit-text-stroke:${Math.round(9 * s)}px #0b0d13; paint-order:stroke fill; filter:drop-shadow(0 ${Math.round(6 * s)}px ${Math.round(10 * s)}px rgba(0,0,0,0.75)); }
    .ca-tag { position:absolute; transform:translate(-50%,-100%); background:rgba(10,14,24,0.88); color:#fff;
      border-left:${Math.round(6 * s)}px solid #00e5ff; padding:${Math.round(4 * s)}px ${Math.round(12 * s)}px;
      font-size:${Math.round(22 * s)}px; font-weight:900; border-radius:${Math.round(6 * s)}px; white-space:nowrap; }
    .ca-xfade { position:absolute; inset:0; background:#000; opacity:0; }
  `;
  document.head.appendChild(style);

  const root = document.createElement('div');
  root.className = 'ca-hud';
  root.innerHTML = `
    <div class="ca-header"><div class="ca-header-top"></div><div class="ca-header-big"></div></div>
    <div class="ca-radio"><div class="ca-radio-who"></div><div class="ca-radio-msg"></div><div class="ca-wave">${'<span></span>'.repeat(14)}</div></div>
    <div class="ca-gearbox"><div style="font-size:${Math.round(20 * s)}px;color:#9eb0cc;font-weight:800;letter-spacing:1.5px">CÂMBIO</div><div class="ca-gears-row"></div><div class="ca-gear-pill" style="margin-top:${Math.round(10 * s)}px;background:#e42024;color:#fff;font-weight:900;font-size:${Math.round(26 * s)}px;padding:${Math.round(4 * s)}px ${Math.round(16 * s)}px;border-radius:${Math.round(8 * s)}px;display:none"></div></div>
    <div class="ca-pos"><div style="font-size:${Math.round(20 * s)}px;color:#9eb0cc;font-weight:800">POSIÇÃO</div><div class="ca-pos-val" style="font-size:${Math.round(60 * s)}px;color:#fff;font-weight:900;line-height:1">P1</div></div>
    <div class="ca-tags"></div>
    <div class="ca-caption"></div>
    <div class="ca-xfade"></div>
  `;
  document.body.appendChild(root);

  const elHeader = root.querySelector('.ca-header');
  const elRadio = root.querySelector('.ca-radio');
  const elGear = root.querySelector('.ca-gearbox');
  const elPos = root.querySelector('.ca-pos');
  const elTags = root.querySelector('.ca-tags');
  const elCap = root.querySelector('.ca-caption');
  const elXfade = root.querySelector('.ca-xfade');
  const waveBars = [...elRadio.querySelectorAll('.ca-wave span')];

  return {
    reset() {
      elHeader.style.display = 'none';
      elRadio.style.display = 'none';
      elGear.style.display = 'none';
      elPos.style.display = 'none';
      elTags.innerHTML = '';
      elXfade.style.opacity = '0';
    },
    showHeader(top, big, accent = '#e42024') {
      elHeader.style.display = 'block';
      elHeader.style.borderBottomColor = accent;
      elHeader.querySelector('.ca-header-top').textContent = top || '';
      elHeader.querySelector('.ca-header-big').textContent = big || '';
    },
    showRadio(speaker, quote, t, accent = '#e42024') {
      elRadio.style.display = 'block';
      elRadio.style.borderLeftColor = accent;
      elRadio.querySelector('.ca-radio-who').textContent = `📻 ${speaker}`;
      elRadio.querySelector('.ca-radio-msg').textContent = `“${quote}”`;
      waveBars.forEach((b, i) => {
        const h = 22 + 78 * Math.abs(Math.sin(t * 14 + i * 0.9));
        b.style.height = `${h}%`;
      });
    },
    showGearbox(brokenList = [], activeGear = 6, pillText = '') {
      elGear.style.display = 'block';
      const row = elGear.querySelector('.ca-gears-row');
      row.innerHTML = [1, 2, 3, 4, 5, 6].map((g) => {
        const cls = brokenList.includes(g) ? 'ca-gear dead' : (g === activeGear ? 'ca-gear active' : 'ca-gear');
        return `<div class="${cls}">${g}</div>`;
      }).join('');
      const pill = elGear.querySelector('.ca-gear-pill');
      pill.style.display = pillText ? 'inline-block' : 'none';
      pill.textContent = pillText;
    },
    showPosition(posStr) {
      elPos.style.display = 'block';
      elPos.querySelector('.ca-pos-val').textContent = posStr;
    },
    setDriverTags(tags) {
      elTags.innerHTML = tags.filter(t => t.visible).map(t =>
        `<div class="ca-tag" style="left:${t.x.toFixed(1)}px;top:${t.y.toFixed(1)}px;border-left-color:${t.color || '#00e5ff'}">${t.label}</div>`
      ).join('');
    },
    setCaption(htmlText) {
      elCap.innerHTML = htmlText || '';
    },
    setFade(alpha, color = '#000000') {
      elXfade.style.background = color;
      elXfade.style.opacity = String(clamp(alpha));
    },
  };
}
