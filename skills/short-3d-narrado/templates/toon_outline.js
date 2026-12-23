// toon_outline.js — contorno preto de desenho animado (casca invertida com espessura em pixels).
// Uso: import { addOutline } from '/__skill__/toon_outline.js';
//      addOutline(grupo, { px: 2.2, color: 0x16161c, resolution: [1080, 1920] });
// Funciona em malhas comuns (também nas juntadas da cidade). Ignora planos (rosto) e materiais transparentes.
import { THREE } from './corrida_hybrid_engine.js';

const cache = new Map();
export function outlineMaterial(px = 2.2, color = 0x16161c, resolution = [1080, 1920]) {
  const k = px + '|' + color + '|' + resolution.join('x');
  if (cache.has(k)) return cache.get(k);
  const m = new THREE.ShaderMaterial({
    uniforms: { uPx: { value: px }, uRes: { value: new THREE.Vector2(...resolution) }, uColor: { value: new THREE.Color(color) }, uFar: { value: 140 } },
    vertexShader: `uniform float uPx; uniform vec2 uRes; uniform float uFar; varying float vFade;
      void main(){ vec4 mv = modelViewMatrix * vec4(position,1.0); vec4 clip = projectionMatrix * mv;
        vec3 n = normalize(normalMatrix * normal); vec2 d = n.xy; float l = length(d); d = l > 1e-4 ? d / l : vec2(0.0);
        vFade = clamp(1.0 + mv.z / uFar, 0.0, 1.0);
        clip.xy += d * uPx * vFade * 2.0 / uRes * clip.w; gl_Position = clip; }`,
    fragmentShader: `uniform vec3 uColor; varying float vFade; void main(){ if (vFade < 0.02) discard; gl_FragColor = vec4(uColor, 1.0); }`,
    side: THREE.BackSide,
  });
  cache.set(k, m); return m;
}
export function addOutline(root, o = {}) {
  const mat = outlineMaterial(o.px ?? 2.2, o.color ?? 0x16161c, o.resolution ?? [1080, 1920]);
  if (o.far) mat.uniforms.uFar.value = o.far;
  const alvo = [];
  root.traverse((n) => {
    if (!n.isMesh || n.userData.isOutline || n.userData.noOutline) return;
    const ms = Array.isArray(n.material) ? n.material : [n.material];
    if (ms.some((m) => m.transparent || m.isMeshBasicMaterial)) return;
    const g = n.geometry; if (!g || !g.attributes.normal) return;
    g.computeBoundingBox(); const s = new THREE.Vector3(); g.boundingBox.getSize(s);
    if (Math.min(s.x, s.y, s.z) < 1e-3 && !o.planes) return; // planos (rosto, decalques)
    alvo.push(n);
  });
  for (const n of alvo) { const h = new THREE.Mesh(n.geometry, mat); h.userData.isOutline = true; h.castShadow = h.receiveShadow = false; h.frustumCulled = n.frustumCulled; n.add(h); }
  return mat;
}
