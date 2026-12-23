// Biblioteca de locais: céus HDRI, chãos PBR e modelos CC0 para o motor corrida_hybrid_engine.js.
// Arquivos em D:\Cloude\biblioteca-locais, servidos por render_hybrid_short.py em /__locais__/.
// Catálogo: /__locais__/catalogo.json (skill biblioteca-locais).
import * as THREE from './vendor/three.module.js';
import { RGBELoader } from './vendor/RGBELoader.js';
import { GLTFLoader } from './vendor/GLTFLoader.js';

export const LOCAIS = '/__locais__';

const _texLoader = new THREE.TextureLoader();
const _gltf = new GLTFLoader();
const _cacheGltf = new Map();

/**
 * Troca a luz de estúdio genérica (RoomEnvironment) por um céu HDRI real.
 * Chame DEPOIS de stage.setMood(), porque setMood pinta o fundo de cor sólida.
 * @param stage  retorno de createCorridaStage()
 * @param id     id do HDRI no catálogo (ex.: 'autoshop_01') ou URL completa de um .hdr
 * @param opts.fundo        true: o céu aparece atrás da cena; false: só ilumina e reflete
 * @param opts.desfoque     0 a 1: desfoca o céu de fundo (0.05 a 0.15 imita profundidade de campo)
 * @param opts.intensidade  força da luz do HDRI nos materiais (1 = natural)
 * @param opts.brilhoFundo  brilho do céu visível
 * @param opts.semNeblina   remove a neblina do mood, que esconderia o céu
 */
export async function aplicarHDRI(stage, id, opts = {}) {
  const { fundo = true, desfoque = 0, intensidade = 1, brilhoFundo = 1, semNeblina = fundo, res = '2k' } = opts;
  const url = id.includes('/') ? id : `${LOCAIS}/hdri/${id}/${id}_${res}.hdr`;
  const tex = await new RGBELoader().loadAsync(url);
  tex.mapping = THREE.EquirectangularReflectionMapping;
  const pmrem = new THREE.PMREMGenerator(stage.renderer);
  const env = pmrem.fromEquirectangular(tex).texture;
  pmrem.dispose();
  const { scene } = stage;
  scene.environment = env;
  if ('environmentIntensity' in scene) scene.environmentIntensity = intensidade; // r163+
  else scene.traverse((o) => { if (o.material && 'envMapIntensity' in o.material) o.material.envMapIntensity = intensidade; });
  if (fundo) {
    scene.background = tex;
    scene.backgroundBlurriness = desfoque;
    scene.backgroundIntensity = brilhoFundo;
  }
  if (semNeblina) scene.fog = null;
  return { tex, env };
}

/**
 * Chão (ou parede) com textura PBR real, repetida em metros.
 * @param id            id da textura (ex.: 'asphalt_02')
 * @param opts.largura  metros em X; opts.comprimento: metros em Z
 * @param opts.ladrilho tamanho em metros de uma repetição da textura (asfalto ~4, piso ~2)
 */
export function chaoPBR(stage, id, opts = {}) {
  const { largura = 60, comprimento = 120, ladrilho = 4, y = 0, res = '2k', cor = 0xffffff } = opts;
  const base = `${LOCAIS}/texturas/${id}`;
  const rep = [largura / ladrilho, comprimento / ladrilho];
  const carregar = (nome, srgb) => {
    const t = _texLoader.load(`${base}/${nome}_${res}.jpg`);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(rep[0], rep[1]);
    t.anisotropy = stage.renderer.capabilities.getMaxAnisotropy();
    if (srgb) t.colorSpace = THREE.SRGBColorSpace;
    return t;
  };
  const mat = new THREE.MeshStandardMaterial({
    color: cor,
    map: carregar('cor', true),
    normalMap: carregar('normal', false),
    roughnessMap: carregar('rugosidade', false),
    roughness: 1,
    metalness: 0,
  });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(largura, comprimento), mat);
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.y = y;
  mesh.receiveShadow = true;
  stage.scene.add(mesh);
  return mesh;
}

/**
 * Carrega um modelo da biblioteca já no contrato do motor: 1 unidade = 1 m, base em y = 0,
 * centrado em x/z, sombras ligadas.
 * @param caminho  'kenney/racing-kit/pitsGarage' | 'polyhaven/Barrel_01' | URL completa
 * @param opts.altura  altura final em metros (redimensiona); ou opts.escala para um fator fixo
 */
export async function carregarModelo(stage, caminho, opts = {}) {
  const { altura, escala, posicao = [0, 0, 0], rotacaoY = 0, adicionar = true } = opts;
  const url = await _resolverModelo(caminho);
  if (!_cacheGltf.has(url)) _cacheGltf.set(url, _gltf.loadAsync(url));
  const gltf = await _cacheGltf.get(url);
  const obj = gltf.scene.clone(true);
  obj.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  const caixa = new THREE.Box3().setFromObject(obj);
  const tam = caixa.getSize(new THREE.Vector3());
  const f = escala ?? (altura ? altura / Math.max(tam.y, 1e-6) : 1);
  const centro = caixa.getCenter(new THREE.Vector3());
  const pivo = new THREE.Group();
  obj.position.set(-centro.x, -caixa.min.y, -centro.z);
  pivo.add(obj);
  pivo.scale.setScalar(f);
  pivo.position.set(...posicao);
  pivo.rotation.y = rotacaoY;
  pivo.userData.tamanho = tam.multiplyScalar(f);
  if (adicionar) stage.scene.add(pivo);
  return pivo;
}

let _catalogo;
async function _resolverModelo(caminho) {
  if (caminho.includes('://') || caminho.startsWith('/')) return caminho;
  if (caminho.startsWith('kenney/')) return `${LOCAIS}/modelos/${caminho}.glb`;
  _catalogo ??= fetch(`${LOCAIS}/catalogo.json`).then((r) => r.json());
  const cat = await _catalogo;
  const id = caminho.replace(/^polyhaven\//, '');
  const item = cat.modelos.find((m) => m.id === id);
  if (!item) throw new Error(`modelo não está no catálogo: ${caminho}`);
  return `${LOCAIS}/${item.caminho}`;
}

/**
 * Atalho: monta um local pronto do catálogo (céu + chão), ex.: montarLocal(stage, 'box_f1').
 * Os locais prontos ficam em catalogo.json -> "locais".
 */
export async function montarLocal(stage, nome, opts = {}) {
  _catalogo ??= fetch(`${LOCAIS}/catalogo.json`).then((r) => r.json());
  const cat = await _catalogo;
  const l = cat.locais[nome];
  if (!l) throw new Error(`local não existe no catálogo: ${nome}`);
  if (l.mood) stage.setMood(l.mood);
  await aplicarHDRI(stage, l.hdri, { ...l.hdriOpts, ...opts.hdri });
  const chao = l.chao ? chaoPBR(stage, l.chao, { ...l.chaoOpts, ...opts.chao }) : null;
  const pecas = [];
  for (const p of l.pecas || []) pecas.push(await carregarModelo(stage, p.modelo, p));
  return { chao, pecas };
}
