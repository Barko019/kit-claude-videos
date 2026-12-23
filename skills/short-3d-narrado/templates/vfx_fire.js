/**
 * Fogo "realista estilizado" para o motor Corrida Hybrid (determinístico: tudo é função de t).
 *
 * createFireFX({ sources, camera })
 *   sources: [{ x, y, z, w, h, k }] pontos de onde saem labaredas (coordenadas do grupo; w/h = tamanho da chama, k = força)
 * fx.group (adicione à cena e posicione/rotacione junto com o carro em chamas)
 * fx.update(t, intensity = 1, wind = [0.25, 0])   // chama por quadro; intensity 0..1 (0 = apagado)
 *
 * Camadas: labaredas em billboard com shader (fbm + distorção de domínio + rampa de cor HDR, núcleo > 1 para o bloom),
 * fumaça escura subindo e abrindo (billboards com fbm, mistura normal), brasas (pontos aditivos subindo com deriva),
 * duas luzes pontuais tremulando e um brilho no chão. Fica bem melhor com createBloom() (bloom só pega o núcleo HDR).
 *
 * Técnicas adaptadas de skills MIT de three.js (CloudAI-X/threejs-skills: shaders e pós-processamento;
 * scottstts/threejs-awesome-graphics-agent-skills: rampa de temperatura do fogo volumétrico).
 */
import * as THREE from './vendor/three.module.js';
import { EffectComposer } from './vendor/pp/EffectComposer.js';
import { RenderPass } from './vendor/pp/RenderPass.js';
import { UnrealBloomPass } from './vendor/pp/UnrealBloomPass.js';
import { OutputPass } from './vendor/pp/OutputPass.js';

const NOISE = /* glsl */`
float hash21(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float vnoise(vec2 p){ vec2 i = floor(p), f = fract(p); vec2 u = f * f * (3.0 - 2.0 * f);
  float a = hash21(i), b = hash21(i + vec2(1.0, 0.0)), c = hash21(i + vec2(0.0, 1.0)), d = hash21(i + vec2(1.0, 1.0));
  return mix(mix(a, b, u.x), mix(c, d, u.x), u.y); }
float fbm(vec2 p){ float v = 0.0, a = 0.5; mat2 r = mat2(0.8, 0.6, -0.6, 0.8);
  for (int i = 0; i < 5; i++) { v += a * vnoise(p); p = r * p * 2.03; a *= 0.5; } return v; }
`;

const VERT = /* glsl */`
varying vec2 vUv;
void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
`;

const FLAME_FRAG = /* glsl */`
uniform float uTime; uniform float uSeed; uniform float uInt;
varying vec2 vUv;
${NOISE}
vec3 ramp(float t){
  vec3 c = mix(vec3(0.0), vec3(0.55, 0.05, 0.01), smoothstep(0.0, 0.2, t));
  c = mix(c, vec3(1.0, 0.36, 0.03), smoothstep(0.2, 0.5, t));
  c = mix(c, vec3(1.0, 0.55, 0.12), smoothstep(0.5, 0.85, t));
  c = mix(c, vec3(1.0, 0.78, 0.42), smoothstep(0.9, 1.0, t));
  return c;
}
void main(){
  float h = vUv.y; float x = (vUv.x - 0.5) * 2.0;
  vec2 q = vec2(x * 1.4 + uSeed * 7.1, h * 2.2 - uTime * 1.9 + uSeed * 3.3);
  vec2 w = vec2(fbm(q + vec2(0.0, 1.3)), fbm(q + vec2(5.2, 1.7)));
  float n = fbm(q * 1.6 + 1.7 * w);
  float xs = x + (n - 0.5) * 1.1 * h + sin(uTime * 3.1 + uSeed * 9.0 + h * 4.0) * 0.08 * h;
  float width = mix(1.0, 0.10, pow(h, 1.2));
  float shape = 1.0 - smoothstep(width * 0.15, width, abs(xs));
  float d = shape * smoothstep(0.0, 0.06, h) * (n * 1.5 - h * 1.15 + 0.38);
  d *= smoothstep(0.25, 0.6, fbm(q * 2.7 + w * 2.0) + 0.45 - h * 0.35); // rasga o topo em línguas soltas
  float heat = clamp(d * 1.3 * uInt, 0.0, 1.0);
  vec3 col = ramp(heat) * (0.62 + 0.35 * smoothstep(0.9, 1.0, heat));
  float a = smoothstep(0.03, 0.4, heat);
  // borda fria = vermelho escuro quase opaco (fuligem), núcleo = emite luz
  gl_FragColor = vec4(col * a * 0.7, a * 0.8); // pré-multiplicado: soma luz sem estourar em branco
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;

const SMOKE_FRAG = /* glsl */`
uniform float uTime; uniform float uSeed; uniform float uAlpha; uniform float uPhase;
varying vec2 vUv;
${NOISE}
void main(){
  vec2 c = vUv - 0.5;
  vec2 q = vUv * 2.4 + vec2(uSeed * 5.0, -uTime * 0.25);
  float n = fbm(q + fbm(q * 1.3 + uSeed));
  float r = length(c * vec2(1.0, 1.15)) + (n - 0.5) * 0.45;
  float puff = 1.0 - smoothstep(0.18, 0.5, r);
  float a = puff * uAlpha * (0.75 + 0.6 * n);
  vec3 col = mix(vec3(0.025, 0.022, 0.022), vec3(0.13, 0.12, 0.115), n); // gasolina = fumaça preta
  col += vec3(0.45, 0.16, 0.03) * (1.0 - uPhase) * (1.0 - smoothstep(0.0, 0.35, r)) * 0.35; // base iluminada pelo fogo
  gl_FragColor = vec4(col, clamp(a, 0.0, 0.92));
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;

function softDot() {
  const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d');
  const g = x.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.35, 'rgba(255,220,160,0.8)'); g.addColorStop(1, 'rgba(255,120,40,0)');
  x.fillStyle = g; x.fillRect(0, 0, 64, 64); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

export function createFireFX({ sources, camera }) {
  const group = new THREE.Group();
  const S = sources || [{ x: 0, y: 0.2, z: 0, w: 1.6, h: 2.6, k: 1 }];
  // -------- labaredas (2 camadas por ponto: corpo largo + língua alta e fina)
  const flames = [];
  S.forEach((s, i) => {
    [[1.0, 1.0, 0, 1.0], [0.62, 1.2, 0.37, 0.6]].forEach(([sw, sh, off, ik], j) => {
      const mat = new THREE.ShaderMaterial({
        uniforms: { uTime: { value: 0 }, uSeed: { value: i * 1.37 + j * 0.61 + 0.2 }, uInt: { value: 1 } },
        vertexShader: VERT, fragmentShader: FLAME_FRAG, transparent: true, depthWrite: false,
        blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
        side: THREE.DoubleSide, toneMapped: true,
      });
      const geo = new THREE.PlaneGeometry(1, 1); geo.translate(0, 0.5, 0);
      const m = new THREE.Mesh(geo, mat); m.renderOrder = 10 + j; m.frustumCulled = false;
      m.userData = { s, sw, sh, off, ik }; group.add(m); flames.push(m);
    });
  });
  // -------- fumaça
  const SMOKE_N = 14; const smokes = [];
  for (let i = 0; i < SMOKE_N; i++) {
    const mat = new THREE.ShaderMaterial({ uniforms: { uTime: { value: 0 }, uSeed: { value: i * 0.73 }, uAlpha: { value: 0 }, uPhase: { value: 0 } },
      vertexShader: VERT, fragmentShader: SMOKE_FRAG, transparent: true, depthWrite: false, side: THREE.DoubleSide });
    const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), mat); m.renderOrder = 5; m.frustumCulled = false; m.userData.k = i; group.add(m); smokes.push(m);
  }
  // -------- brasas
  const EMB = 140; const ePos = new Float32Array(EMB * 3); const eGeo = new THREE.BufferGeometry();
  eGeo.setAttribute('position', new THREE.BufferAttribute(ePos, 3));
  const embers = new THREE.Points(eGeo, new THREE.PointsMaterial({ map: softDot(), color: 0xffb347, size: 0.06, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, sizeAttenuation: true }));
  embers.frustumCulled = false; embers.renderOrder = 12; group.add(embers);
  // -------- luzes e brilho no chão
  const l1 = new THREE.PointLight(0xff6a1a, 0, 16, 1.6), l2 = new THREE.PointLight(0xff9a3a, 0, 10, 1.8);
  group.add(l1, l2);
  const gc = document.createElement('canvas'); gc.width = gc.height = 128; const gx = gc.getContext('2d');
  const gg = gx.createRadialGradient(64, 64, 4, 64, 64, 64); gg.addColorStop(0, 'rgba(255,140,40,0.9)'); gg.addColorStop(1, 'rgba(255,80,10,0)'); gx.fillStyle = gg; gx.fillRect(0, 0, 128, 128);
  const glowTex = new THREE.CanvasTexture(gc);
  const glow = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: glowTex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
  glow.rotation.x = -Math.PI / 2; glow.position.y = 0.02; group.add(glow);
  // marca de queimado no asfalto
  const sc = document.createElement('canvas'); sc.width = sc.height = 128; const sx = sc.getContext('2d');
  const sg = sx.createRadialGradient(64, 64, 6, 64, 64, 64); sg.addColorStop(0, 'rgba(8,7,6,0.85)'); sg.addColorStop(1, 'rgba(8,7,6,0)'); sx.fillStyle = sg; sx.fillRect(0, 0, 128, 128);
  const scorch = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(sc), transparent: true, depthWrite: false }));
  scorch.rotation.x = -Math.PI / 2; scorch.position.y = 0.015; group.add(scorch);

  // extensão das fontes (para fumaça, luz e chão)
  const xs = S.map((s) => s.x), zs = S.map((s) => s.z);
  const cx = (Math.min(...xs) + Math.max(...xs)) / 2, cz = (Math.min(...zs) + Math.max(...zs)) / 2;
  const span = Math.max(1.5, Math.max(...xs) - Math.min(...xs) + 1.2, Math.max(...zs) - Math.min(...zs) + 1.2);
  glow.scale.set(span * 2.2, span * 2.2, 1); glow.position.x = cx; glow.position.z = cz;
  scorch.scale.set(span * 1.4, span * 1.1, 1); scorch.position.x = cx; scorch.position.z = cz;
  l1.position.set(cx, 1.4, cz); l2.position.set(cx + 0.4, 0.7, cz + 0.8);

  const camLocal = new THREE.Vector3(), wp = new THREE.Vector3();
  function faceCamera(m) { // billboard cilíndrico (fica de pé)
    m.getWorldPosition(wp); camLocal.copy(camera.position);
    const ang = Math.atan2(camLocal.x - wp.x, camLocal.z - wp.z);
    const parentRot = new THREE.Euler().setFromQuaternion(group.getWorldQuaternion(new THREE.Quaternion()), 'YXZ').y;
    m.rotation.set(0, ang - parentRot, 0);
  }
  function faceCameraFull(m) { m.quaternion.copy(group.getWorldQuaternion(new THREE.Quaternion()).invert().multiply(camera.quaternion)); }

  function update(t, intensity = 1, wind = [0.25, 0]) {
    group.visible = intensity > 0.005;
    if (!group.visible) return;
    group.updateMatrixWorld(true);
    const flick = 0.85 + 0.1 * Math.sin(t * 17.3) + 0.06 * Math.sin(t * 29.1 + 1.3) + 0.04 * Math.sin(t * 43.7);
    flames.forEach((m) => {
      const { s, sw, sh, off, ik } = m.userData;
      const k = s.k ?? 1; const pul = 1 + 0.08 * Math.sin(t * (5 + off * 7) + s.x * 3);
      m.position.set(s.x + wind[0] * 0.2, s.y, s.z + wind[1] * 0.2);
      m.scale.set(s.w * sw * (0.75 + 0.25 * intensity), s.h * sh * pul * (0.45 + 0.55 * intensity) * k, 1);
      m.material.uniforms.uTime.value = t; m.material.uniforms.uInt.value = intensity * k * ik;
      faceCamera(m);
      m.rotation.z = -wind[0] * 0.25; // inclina com o vento
    });
    smokes.forEach((m) => {
      const i = m.userData.k, ph = (t * 0.16 + i / SMOKE_N) % 1;
      const src = S[i % S.length];
      m.position.set(src.x + wind[0] * ph * 6 + Math.sin(i * 2.3) * 0.4, src.y + 1.2 + ph * 7.5, src.z + wind[1] * ph * 6 + Math.cos(i * 1.7) * 0.3);
      const sz = 1.4 + ph * 5.5; m.scale.set(sz, sz, 1);
      m.material.uniforms.uTime.value = t; m.material.uniforms.uPhase.value = ph;
      m.material.uniforms.uAlpha.value = intensity * Math.sin(Math.PI * Math.min(1, ph * 1.15)) * 0.85;
      faceCameraFull(m);
    });
    for (let i = 0; i < EMB; i++) {
      const life = 1.6 + (i % 7) * 0.18, ph = ((t + i * 0.377) % life) / life;
      const src = S[i % S.length];
      const ox = Math.sin(i * 12.9898) * src.w * 0.4, oz = Math.cos(i * 78.233) * 0.5;
      ePos[i * 3] = src.x + ox + wind[0] * ph * 3 + Math.sin(t * 2.1 + i) * 0.25 * ph;
      ePos[i * 3 + 1] = src.y + 0.3 + ph * (2.5 + (i % 5) * 0.6) * (0.4 + 0.6 * intensity);
      ePos[i * 3 + 2] = src.z + oz + wind[1] * ph * 3 + Math.cos(t * 1.7 + i) * 0.25 * ph;
    }
    eGeo.attributes.position.needsUpdate = true; embers.material.opacity = intensity * 0.95;
    l1.intensity = intensity * 9 * flick; l2.intensity = intensity * 4 * (1.7 - flick);
    glow.material.opacity = intensity * 0.4 * flick; scorch.material.opacity = Math.min(1, 0.3 + intensity);
  }
  return { group, update };
}

/** Bloom só no que passa de 1.0 (o núcleo HDR do fogo, faróis, luzes emissivas). Use post.render() no lugar de renderer.render(). */
export function createBloom(renderer, scene, camera, { strength = 0.45, radius = 0.4, threshold = 1.0 } = {}) {
  const size = renderer.getSize(new THREE.Vector2());
  const rt = new THREE.WebGLRenderTarget(size.x * renderer.getPixelRatio(), size.y * renderer.getPixelRatio(), { type: THREE.HalfFloatType, samples: 4 });
  const composer = new EffectComposer(renderer, rt);
  composer.addPass(new RenderPass(scene, camera));
  const bloom = new UnrealBloomPass(new THREE.Vector2(size.x, size.y), strength, radius, threshold);
  composer.addPass(bloom);
  composer.addPass(new OutputPass());
  return { composer, bloom, render: () => composer.render() };
}
