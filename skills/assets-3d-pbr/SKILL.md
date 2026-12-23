---
name: assets-3d-pbr
description: >
  Pipeline para criar, carregar (.glb via GLTFLoader) ou construir modelos 3D multi-peças
  detalhados com materiais PBR, RoomEnvironment, piso com reflexo planar real (Reflector)
  e LEDs emissivos no motor Three.js + Chrome CDP GPU (ou Blender/Meshy quando disponíveis).
  Use sempre que uma cena 3D precisar de carros de F1, karts, documentos, móveis, troféus
  ou cenários ricos sem aparência de caixas simples.
---

# Assets 3D Detalhados (`.glb` + Three.js PBR + Reflexo Planar)

Skill complementar para eliminar objetos "blocados" em vídeos 3D e garantir o acabamento visual do estilo *Corrida Animada*.

## 0. Cenários, céus e chãos prontos
Antes de construir um lugar do zero, use a skill `biblioteca-locais` (`D:\Cloude\biblioteca-locais`): céus HDRI reais no lugar do `RoomEnvironment`, chãos PBR, kits Kenney (box, arquibancada, cidade, móveis) e 25 locais prontos via `montarLocal(stage, 'box_f1')` em `/__skill__/locais.js`.

## 1. Fontes de Modelos 3D (Ordem de Preferência nesta Máquina)
1. **Modelos `.glb` locais ou gerados (via `GLTFLoader` em `corrida_hybrid_engine.js`):**
   - Carregue direto em `scene.html` via `new GLTFLoader().load(...)` e normalize escala/pivô automaticamente.
2. **Construtores PBR Multi-Peças (`short-3d-narrado/templates/corrida_hybrid_engine.js`):**
   - Quando não houver `.glb` externo nem Node/Blender instalados, use `buildDetailedF1Car()` e composições `LatheGeometry` / `ExtrudeGeometry` / `CapsuleGeometry` + `CanvasTexture` de patrocínios em alta definição (monocoque afilado, sidepods esculpidos, asas multi-elemento com endplates, braços de suspensão *wishbone*, capacete com viseira espelhada, pneus com anel lateral colorido/sulcos e luz de chuva emissiva).
   - **Proibido** representar carros, karts ou vans apenas com `BoxGeometry` retangular crua.
3. **Plugin Meshy / Kits CC0 / Blender:** exportar `.glb` para `assets/models/`. Blender 5.3 está instalado (skill `blender-3d`; reduzir malha/textura com `uv run tools/blender_render.py reduce` em `D:\Cloude\agent-video-toolkit`).

## 2. Contrato Obrigatório de Escala e Orientação
- **Unidades:** `1 unidade = 1 metro` (carro F1 `~4.6–5.0 m`, kart `~1.8 m`, personagem 2D `~1.75 m`).
- **Pivô:** base exata das rodas/pés tocando `y = 0.0` (`minY === 0`), centrado em `x = 0, z = 0`.
- **Frente do veículo:** `+Z` (documentado e consistente com `spinWheels(dist)`).
- **Sombras:** `castShadow = true` nos veículos/personagens e `receiveShadow = true` no asfalto/piso.

## 3. PBR, `RoomEnvironment` e Reflexo Planar (`Reflector`)
- **Ambiente PBR obrigatório:** sempre ative `scene.environment = pmrem.fromScene(new RoomEnvironment(renderer), 0.04).texture` (já incluso em `createCorridaStage()`). Sem isso, metais e viseiras ficam pretos!
- **Piso Espelhado / Pista Molhada (`stage.addReflectiveFloor()`):**
  - Usa `Reflector` real do Three.js sob uma camada semitransparente de asfalto/epóxi (`roughness: 0.28`), refletindo carros 3D, faixas de LED do teto e personagens 2D invertidos no chão (assinatura visual de corridas na chuva e garagens da McLaren/Red Bull/Ferrari).
- **Decalques, Placas e Documentos:**
  - Gere texturas `Canvas2D` em `1024x1024` (livro aberto da FIA com `SUPERLICENÇA • Art. 5` + carimbo vermelho `18 ANOS`, pórticos `INTERLAGOS`, patrocinadores de barreira `Hankook`, `PIRELLI`, `Shell`) para nitidez absoluta em close-up.

## 4. Checklist Anti-Bloco (Antes do Render Final)
- [ ] Rodou `--stills out/qa_sheet.jpg` e conferiu cada objeto em close-up?
- [ ] Carros exibem bico afilado, sidepods curvos, asas multi-flap, suspensão, capacete com viseira e pneus sólidos com anel lateral?
- [ ] Garagens e pistas de chuva estão usando `addReflectiveFloor()` com reflexo visível?
- [ ] Nenhum poste, grade ou parede de box está atravessando a câmera?
