// realismo.js — pipeline de pós-processo para o motor do Além do Grid (Three r160, ES module, sem bundler).
// Colocar ao lado de corrida_hybrid_engine.js; usa ./vendor/pp/* (copiar de vendor-pp-pronto/).
//
//   const fx = criarRealismo(renderer, scene, camera, W, H, {
//     ao:   { radius: 0.6, intensity: 0.75 },          // GTAO (null = desliga)
//     dof:  { focus: 9, aperture: 0.0025, maxblur: 0.008 }, // BokehPass (null = desliga)
//     mb:   { samples: 12, shutter: 0.5 },             // motion blur por acúmulo: 12 sub-quadros, obturador 180°
//     grade:{ contrast: 1.06, sat: 1.08, lift: [0.01,0.01,0.02], gain: [1.02,1.0,0.97], vignette: 0.22 },
//     heat: { strength: 0.0025, y0: 0.46, y1: 0.58 },  // tremor de calor numa faixa da tela (0 = desliga)
//     fps: 30,
//   });
//   // no loop de captura, em vez de renderer.render(scene, camera):
//   fx.render(t, (tk) => aplicarCena(tk));   // aplicarCena posiciona carros/câmera no tempo tk
//
// Regras: SEM bloom global (lava a cor dos bonecos). Acumula em HDR linear e só tonemapeia no fim (fisicamente certo).
import * as THREE from './vendor/three.module.js';
import { EffectComposer } from './vendor/pp/EffectComposer.js';
import { RenderPass } from './vendor/pp/RenderPass.js';
import { GTAOPass } from './vendor/pp/GTAOPass.js';
import { BokehPass } from './vendor/pp/BokehPass.js';

export function criarRealismo(renderer, scene, camera, W, H, o = {}) {
  const fps = o.fps || 30;
  const rtOpts = { type: THREE.HalfFloatType, depthBuffer: true, samples: 4 };
  const composer = new EffectComposer(renderer, new THREE.WebGLRenderTarget(W, H, rtOpts));
  composer.renderToScreen = false;
  composer.addPass(new RenderPass(scene, camera));
  let gtao = null, bokeh = null;
  if (o.ao) {
    gtao = new GTAOPass(scene, camera, W, H);
    gtao.blendIntensity = o.ao.intensity ?? 0.75;
    gtao.updateGtaoMaterial({ radius: o.ao.radius ?? 0.6, distanceExponent: 1.5, thickness: 1.0, scale: 1.0, samples: 16 });
    gtao.updatePdMaterial({ lumaPhi: 10, depthPhi: 2, normalPhi: 3, radius: 6, rings: 4, samples: 16 });
    composer.addPass(gtao);
  }
  if (o.dof) { bokeh = new BokehPass(scene, camera, o.dof); composer.addPass(bokeh); }

  const acc = new THREE.WebGLRenderTarget(W, H, { type: THREE.HalfFloatType, depthBuffer: false });
  const quad = (mat) => { const s = new THREE.Scene(); s.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mat)); return s; };
  const ortho = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const vs = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';
  const accMat = new THREE.ShaderMaterial({
    uniforms: { tSrc: { value: null }, w: { value: 1 } }, vertexShader: vs,
    fragmentShader: 'uniform sampler2D tSrc; uniform float w; varying vec2 vUv; void main(){ gl_FragColor = vec4(texture2D(tSrc, vUv).rgb * w, w); }',
    blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneFactor, depthTest: false, depthWrite: false, toneMapped: false,
  });
  const g = o.grade || {};
  const outMat = new THREE.ShaderMaterial({
    uniforms: {
      tAcc: { value: acc.texture }, time: { value: 0 },
      contrast: { value: g.contrast ?? 1.0 }, sat: { value: g.sat ?? 1.0 },
      lift: { value: new THREE.Vector3(...(g.lift || [0, 0, 0])) }, gain: { value: new THREE.Vector3(...(g.gain || [1, 1, 1])) },
      vignette: { value: g.vignette ?? 0.0 },
      heat: { value: o.heat?.strength ?? 0 }, hy0: { value: o.heat?.y0 ?? 0.45 }, hy1: { value: o.heat?.y1 ?? 0.6 },
    },
    vertexShader: vs,
    fragmentShader: `
      uniform sampler2D tAcc; uniform float time, contrast, sat, vignette, heat, hy0, hy1; uniform vec3 lift, gain; varying vec2 vUv;
      float h(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float n2(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f);
        return mix(mix(h(i), h(i+vec2(1,0)), f.x), mix(h(i+vec2(0,1)), h(i+vec2(1,1)), f.x), f.y); }
      void main(){
        vec2 uv = vUv;
        if (heat > 0.0) { float m = smoothstep(hy0, hy0 + 0.03, uv.y) * (1.0 - smoothstep(hy1 - 0.03, hy1, uv.y));
          uv.x += (n2(vec2(uv.x * 90.0, uv.y * 260.0 - time * 9.0)) - 0.5) * heat * m;
          uv.y += (n2(vec2(uv.x * 70.0 + 3.0, uv.y * 200.0 - time * 7.0)) - 0.5) * heat * 0.6 * m; }
        gl_FragColor = vec4(texture2D(tAcc, uv).rgb, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        vec3 c = gl_FragColor.rgb;
        c = (c - 0.5) * contrast + 0.5;
        float l = dot(c, vec3(0.2126, 0.7152, 0.0722)); c = mix(vec3(l), c, sat);
        c = c * gain + lift * (1.0 - c);
        vec2 d = vUv - 0.5; c *= 1.0 - vignette * smoothstep(0.25, 0.85, dot(d, d) * 2.2);
        c += (h(vUv * 1000.0 + time) - 0.5) / 255.0; // dither anti-banding
        gl_FragColor = vec4(clamp(c, 0.0, 1.0), 1.0);
      }`,
    depthTest: false, depthWrite: false,
  });
  const accScene = quad(accMat), outScene = quad(outMat);

  function render(t, aplicarTempo) {
    const S = Math.max(1, o.mb?.samples || 1), shutter = o.mb?.shutter ?? 0.5;
    renderer.setRenderTarget(acc); renderer.setClearColor(0x000000, 0); renderer.clear();
    for (let k = 0; k < S; k++) {
      const tk = S === 1 ? t : t + ((k + 0.5) / S - 0.5) * (shutter / fps);
      if (aplicarTempo) aplicarTempo(tk);
      composer.render();                       // resultado linear HDR em composer.readBuffer
      accMat.uniforms.tSrc.value = composer.readBuffer.texture; accMat.uniforms.w.value = 1 / S;
      const ac = renderer.autoClear; renderer.autoClear = false; renderer.setRenderTarget(acc); renderer.render(accScene, ortho); renderer.autoClear = ac;
    }
    if (aplicarTempo && S > 1) aplicarTempo(t); // deixa a cena no tempo "oficial" do quadro
    outMat.uniforms.time.value = t;
    renderer.setRenderTarget(null); renderer.render(outScene, ortho);
  }
  function setFoco(dist) { if (bokeh) bokeh.uniforms.focus.value = dist; }
  return { render, setFoco, composer, gtao, bokeh, outMat };
}
