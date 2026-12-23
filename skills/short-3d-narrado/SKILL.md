---
name: short-3d-narrado
description: >
  Cria vídeos verticais (9:16, 55-180 s) ou horizontais no estilo animação híbrida 2D+3D
  narrada ("Corrida Animada": roteiro imersivo em 2ª pessoa "Você é...", personagens 2D
  bean-head com sombreamento interno e macacões vetoriais dentro de cenários 3D PBR com
  reflexo planar no chão/asfalto molhado, carros multi-peças/.glb, cortes dinâmicos a cada
  2.5-5.5 s, Broadcast HUD de F1 com caixa de rádio animada, câmbio/pneus/posição e legendas
  de 2-3 palavras com destaque colorido). Inclui motor nativo Three.js WebGL2 + Chrome CDP GPU
  (zero Node/Remotion necessário). Use sempre que o usuário pedir Shorts ou vídeos no estilo
  Corrida Animada, animação 2D em mundo 3D ou storytelling de F1/esportes.
---

# Short 3D Narrado — Estilo "Corrida Animada" (Híbrido 2D + 3D PBR + Broadcast HUD)

Skill calibrada quadro a quadro a partir das referências do canal *Corrida Animada* (`wf8-Bq5qJLQ` e `Q-d6DKobwdc`) para produzir vídeos verticais (`1080x1920`, `30 fps`, ou proxy `540x960` a `24 fps`) com altíssima retenção.

## Referências Obrigatórias (Ler antes de roteirizar/codar)
1. [`references/roteiro-corrida-animada.md`](./references/roteiro-corrida-animada.md) — Fórmula narrativa em **2ª pessoa (`"Você é [Piloto]..."`)**, arco de 8 atos, ritmo de `~2.8 palavras/s` e callback emocional circular.
2. [`references/visual-e-itens.md`](./references/visual-e-itens.md) — Anatomia exata dos personagens 2D (contorno `#171114`, vinheta radial interna na pele, olhos semicerrados, macacão com logos nítidos e reflexo no piso) + cenários 3D PBR com `Reflector` (asfalto molhado / garagem espelhada).
3. [`references/cortes-camera-hud.md`](./references/cortes-camera-hud.md) — Cortes a cada `2.5–5.5 s`, `cross-dissolve` em saltos de ano, câmera contínua e **Broadcast HUD** (headers inclinados, **Rádio F1 com onda sonora**, **HUD de Câmbio `1..6` com `X` vermelho**, **Pneus**, **Posição `P14→P1`**, tags 3D→2D e legendas com palavra-chave colorida).
4. [`../video/references/documentario-que-prende.md`](../video/references/documentario-que-prende.md) — As 6 regras gerais de clareza visual (1 herói por frase, zero redundância tela-voz, efeito cravado na palavra).
5. [`references/craft-movimento-e-qualidade.md`](./references/craft-movimento-e-qualidade.md) — **Ofício de animação**: easing por papel, molas por amortecimento, tempos de entrada/saída/stagger, lentes em mm (`camera.setFocalLength`), transições com causa, SFX 2–3 frames antes do visual, -14 LUFS, lista de "cara de gerado" e a crítica por contact sheet com nota. Ler antes de animar e antes de entregar.
6. [`references/estudo-assim-aconteceu.md`](./references/estudo-assim-aconteceu.md) — Estilo em estudo (ainda não adotado): personagem 2D só com olhos, mundo 3D low-poly com DOF forte, cards de dado com serifada dourada e fonte, formato "E se...?". Ler quando o usuário pedir esse estilo.

---

## Motor de Renderização Nativo (Sem Node / Sem Remotion!)

Esta máquina possui **Google Chrome + NVIDIA GeForce GTX 1660 Ti + Python 3.12 + FFmpeg**; desde 02/12/2026 também Node 26, Git, uv e **Blender 5.3** (skill `blender-3d`, ~14 s/quadro em 1080p: só para plano-herói curto, vinheta ou `.glb`, não para o Short inteiro). O pipeline oficial do Short continua sendo **Three.js WebGL2 PBR + HTML5 Canvas2D + CSS Broadcast HUD** renderizados deterministicamente via **Headless Chrome CDP (`~22 fps` em GPU)**:

- **Engine JS/Three.js pronta:** [`templates/corrida_hybrid_engine.js`](./templates/corrida_hybrid_engine.js)
  - `createCorridaStage()`: WebGL2 com `ACESFilmicToneMapping`, `RoomEnvironment` PBR, `addReflectiveFloor()` (`Reflector` real para pista molhada e garagem de F1), presets de luz (`day_race`, `rain_storm`, `night_floodlit`, `garage_glossy`, `sunset_callback`) e `projectToScreen()`.
  - `createBeanCharacter2D()`: gera personagens 2D de alta definição (`640x1024`) com contorno grosso, sombreamento interno suave no rosto, sobrancelhas/pálpebras/boca animadas, cabelo característico, macacão com patrocínios vetoriais + bandeira, membros *stick* articulados, jornal opcional acima da cabeça e sombra de contato.
  - `buildDetailedF1Car()` + `GLTFLoader`: carros de F1 PBR multi-peças (monocoque esculpido, sidepods, asas multi-elemento, suspensão wishbone, pneus sulcados ou slick com anel colorido, luz traseira de chuva emissiva) ou carregamento direto de `.glb`.
  - **Preferir para F1 histórica:** [`templates/f1_period_cars.js`](./templates/f1_period_cars.js) → `buildPeriodF1Car({ livery, number, helmet, tcam })`. Liveries prontas: `ferrari2000`, `ferrari2002`, `mclaren2000`, `williams2000`, `jordan2000`, `brawn2009` (ou objeto custom). Monocoque/sidepods por loft de seções (bico alto, airbox, coke-bottle), asas por era, pneus sulcados até 2008 / slicks 2009, rodas 13" com raios + blur em velocidade, números trocáveis (`userData.setNumber`), capacetes (`'msc'`, `'rub'`, `'but'` ou `[base, faixa1, faixa2]`), spray de chuva (`userData.spray.visible` + `updateSpray(t)`). Só blocos de cor da época + números, nunca logos reais. Troque de carro/número por ano (ex.: Ferrari nº 3/4 em 2000 → nº 1/2 em 2001-02).
  - **F1 2011 (era Pirelli/DRS) no `f1_period_cars.js`:** liveries `mclaren2011`, `redbull2011`, `ferrari2011`, `mercedes2011`, `renault2011`, `sauber2011`, `williams2011`. Opções novas: `tyre` (cor da faixa Pirelli: `'#f2c400'` macio, `'#ff7a00'` chuva, `'#5fb8ff'` intermediário), `wet: true` (pneu com sulcos), `userData.setDRS(0..1)` (abre a asa móvel) e `userData.wheels` (`[FL, FR, RL, RR]`, ex.: pneu furado com `wheels[3].scale.set(1, 0.62, 0.92)`). Para trocar pneu de chuva por liso no meio do vídeo, use dois objetos do mesmo carro (um molhado e um seco). Visto no Short Button Canadá 2011.
  - **Cena não carrega ("Timeout aguardando __ready")?** Desde 04/12 o `render_hybrid_short.py` roda `renderAt(0)` no timeout e mostra a pilha do erro real (o mais comum é um campo `undefined` dentro do `hideAll`).
  - **F1 anos 70 (1976) realista:** [`templates/f1_1976_cars.js`](./templates/f1_1976_cars.js) → `build1976Car({ team, number, helmet })`. Times `ferrari312t2`, `mclarenM23`, `surteesTS19`, `hesketh308`, `wolfwilliams` (ou objeto `{ body, accent, dark, wingBand, suit, rim }`). Monocoque por loft, asa dianteira larga com endplates, sidepods em cunha com grade, flat-12 com coletores, asa traseira em pilone, pintura `MeshPhysicalMaterial` com verniz (clearcoat), pneus por perfil (LatheGeometry) com faixa lateral. `userData.setBurn(0..1)` escurece até fuligem; `userData.firePoints` já dá as fontes do fogo. Mesma interface `spinWheels` do módulo 1979.
  - **Fogo realista:** [`templates/vfx_fire.js`](./templates/vfx_fire.js) → `fx = createFireFX({ sources: car.userData.firePoints, camera }); car.add(fx.group); fx.update(t, intensidade, ventoLocal)`. Labaredas por shader (fbm com domain warp, rampa de cor, topo rasgado em línguas), fumaça preta de gasolina, 140 brasas, luz piscando, brilho e marca de queimado no chão. 100% determinístico em `t`. Vento em coordenadas do carro: `[w*cos(yaw), w*sin(yaw)]`. **Não usar o bloom** (`createBloom`) em cenas com bonecos 2D: o OutputPass aplica tone mapping nos materiais `toneMapped:false` e lava os personagens e os carros brancos. O bloom serve só para cena sem 2D. Calibração aprovada: heat `d*1.3`, saída `col*a*0.7, a*0.8`; nunca blending aditivo puro (estoura em branco). Visto no Short do Lauda (Nürburgring 1976).
  - **Torcida:** [`templates/crowd_sprites.js`](./templates/crowd_sprites.js) → `buildCrowd2D({ rows, spacing, size })`, `setPalette('austria'|'brasil'|'tifosi'|'usa')`, `update(t, 'calm'|'cheer'|'boo')`. Mini personagens bean 2D (cabeça grande, contorno, 12 variantes × 3 poses), bandeiras tremulando, 1 draw call. Usar com cadeiras coloridas + alambrado (catch fence). **Nunca** usar bonecos de cápsula/esfera (ficam estranhos).
  - **Semelhança dos bonecos com pessoas reais** (`createBeanCharacter2D`): `faceShape` (`oval`/`jaw`/`round`/`long`), `ears`, `nose: 'long'`, `brows` (espessura), `eyeScale`, `glasses`, `stubble`, `chinLine` e penteados `side_part`, `receding`, `fringe`, `balding_grey`. Receitas: Barrichello 2000-02 = oval + `side_part` escuro + nariz longo + sobrancelha 11; Barrichello 2009/hoje = `receding` (+ `stubble`); Schumacher = `jaw` + `chinLine` + `fringe` castanho + `eyeScale` 0.78; Ross Brawn = `round` + `glasses` + `balding_grey`. Sempre definir o traço mais marcante de cada pessoa real (queixo, cabelo, óculos).
  - **Som de motor:** nunca senoides simples. Usar síntese por ordens de combustão (V10 `cyl=10` 2000-05, V8 `cyl=8` 2006-13), Doppler real na passagem, `onboard()` nos planos de câmera no carro, `lift_off()` com estalos para "tirar o pé" e limitador suave. Modelo: `audio_stems.py` do projeto Barrichello.
  - **Callback do nome no fecho:** se a pronúncia do nome no fim sair diferente, reutilizar o áudio exato da abertura (`callback_nome.py`).
  - **Rádio de equipe:** falas que são rádio passam por efeito de rádio (banda 300–3200 Hz, saturação, chiado, clique de squelch). Modelo: `radio_fx.py` do projeto `D:\Alem-do-Grid\Projetos\barrichello-ordens-ferrari\`.
  - **Voz travada:** rodar o QA Whisper; para cada cena ruim, gerar takes com seeds 21/7/42/77 e grafias fonéticas (`tts_text`), pontuar e escolher (modelo: `voz_melhor_take.py` no mesmo projeto). Evitar frases ambíguas faladas ("vaia a Ferrari" soa "vai a ferrar"; prefira "a torcida inteira vaia a Ferrari"); "pro degrau" → falar "para o degrau".
  - `stage.hud`: headers inclinados estilo F1 TV (`showHeader`), **Caixa de Rádio F1 com waveform animada** (`showRadio`), **HUD de Câmbio interativo** (`showGearbox([3,4,5], 6, 'SÓ A 6ª MARCHA')`), **Contador de Posição** (`showPosition`), **Tags 3D→2D** (`setDriverTags`) e legendas/cross-dissolve (`setFade`).
- **Renderer CLI Python:** [`scripts/render_hybrid_short.py`](./scripts/render_hybrid_short.py)
- **Voz ElevenLabs + Timestamps + SFX:** [`scripts/elevenlabs_tts.py`](./scripts/elevenlabs_tts.py) (usa automaticamente `ELEVENLABS_API_KEY` de `C:\Users\SEU_USUARIO\.claude\.env` e a voz aprovada `17ala2THZ6YghHimBcQ5`).

---

## Pipeline Passo a Passo

### Passo 1 — Roteiro "Você é..." e Tabela de Beats
1. Escreva o roteiro no presente e em **2ª pessoa** (`"Você é..."`) seguindo [`references/roteiro-corrida-animada.md`](./references/roteiro-corrida-animada.md) (ou 3ª pessoa investigativa se o tema for de bastidores puros).
2. Monte a **Tabela de Beats** com cortes médios de **2.5 a 5.5 segundos** (ex.: 16–22 beats para 65 s; 30–42 beats para 140 s), garantindo que **toda frase mude o enquadramento ou acione um objeto/HUD literal** (livro da FIA + carimbo vermelho, câmbio quebrando marcha por marcha, rádio piscando, mecânicos segurando piloto, etc.).
3. Se o usuário pedir validação prévia, aprove o roteiro/beats ou gere um **proxy rápido (`--proxy`, `540x960` @ 24fps)** antes do Full HD.

### Passo 2 — Síntese ElevenLabs (`with-timestamps`) + SFX
1. Salve as cenas em `scenes.json` e execute:
   ```powershell
   python "C:\Users\SEU_USUARIO\.claude\skills\short-3d-narrado\scripts\elevenlabs_tts.py" --scenes scenes.json --out audio
   ```
2. Isso gera `audio/narration_full.wav`, `audio/timeline.json`, `audio/words.json` e `audio/subtitles.ass` (já com palavras-chave coloridas em vermelho `#FF2A2A` / amarelo `#FFD60A` na altura segura `y = 76%`).
3. Gere efeitos sonoros pontuais (`--sfx`) ou trilha discreta (`~-19 dB` abaixo da voz) sincronizados nos timestamps exatos de `words.json` (batida, carimbo, motor reduzindo, chuva, bip de rádio).

### Passo 3 — Construção da Cena Híbrida (`scene.html`)
1. Importe a engine via `import { THREE, createCorridaStage, createBeanCharacter2D, buildDetailedF1Car } from '/__skill__/corrida_hybrid_engine.js';` (servida automaticamente em `localhost` por `render_hybrid_short.py`, com Three.js em cache local sem depender de internet/CORS) e embuta `words.json` / `timeline.json` na cena.
2. Implemente `window.renderAt = (t) => { ... }` 100% determinístico em função de `t` (segundos):
   - **Nunca deixe a câmera parada:** todo plano tem *dolly-in*, *orbit*, *chase cam* atrás do carro ou *pan* de helicóptero com `smootherstep`.
   - **Use `stage.addReflectiveFloor(...)`** em cenas de chuva e garagens de equipe (o reflexo dos carros e dos personagens 2D no chão é assinatura obrigatória do estilo!).
   - **Ative `stage.hud`** nos momentos-chave (header do GP/ano, rádio com onda sonora viva, câmbio/gap/posição) — limpando com `stage.hud.reset()` a cada beat.
   - Use `stage.hud.setFade(...)` (6–10 frames) apenas em saltos temporais grandes (ex.: infância → F1); na ação de pista use **corte seco (`hard cut`)**.
3. Ao final da inicialização, defina `window.__ready = true`.

### Passo 4 — Inspeção Obrigatória por Contact Sheet (`--stills`)
Antes de renderizar o vídeo completo, gere e inspecione visualmente (`read_file`) o mosaico de 16 quadros:
```powershell
python "C:\Users\SEU_USUARIO\.claude\skills\short-3d-narrado\scripts\render_hybrid_short.py" --html scene.html --duration <DUR> --stills out/qa_sheet.jpg
```
Verifique no mosaico:
- Nenhum poste, prédio ou parede bloqueando a câmera;
- Carros, pneus e personagens 2D bem enquadrados dentro da zona segura (`x: 80..1000`, `y: 130..1520`);
- Cards do HUD no topo sem colidir com rostos nem com as legendas embaixo;
- Reflexo no chão visível e iluminação condizente com o clima da cena.

### Passo 4b — Carros NUNCA atravessam carros (obrigatório; o usuário reprovou isso 2 vezes)
- Toda cena com carros define, no fim do `renderMain`, a checagem que preenche `window.__overlap`:
  ```js
  const vis = cars.filter((c) => c.visible); window.__overlap = null;
  for (let a = 0; a < vis.length; a++) for (let b = a + 1; b < vis.length; b++) {
    const dx = Math.abs(vis[a].position.x - vis[b].position.x), dz = Math.abs(vis[a].position.z - vis[b].position.z);
    if (dx < 2.1 && dz < 4.7) window.__overlap = `${sh.k} dx=${dx.toFixed(2)} dz=${dz.toFixed(2)}`;
  }
  ```
- O render final (`render_hybrid_short.py` sem `--stills`) varre a cena inteira antes de começar e **para com erro** se achar dois carros sobrepostos. Para checar antes, sem renderizar: `python scripts/qa_overlap.py scene.html --duration <DUR>`.
- Ao escrever um plano de perseguição ou ultrapassagem: os carros andam em **linhas diferentes (|dx| ≥ 2,2 m)** ou ficam a **≥ 6 m um do outro (|dz|)**. Um F1 tem ~1,9 m de largura e ~4,6 m de comprimento. Perseguição "colada" = linhas diferentes, nunca a mesma linha com distância encolhendo até zero.

### Passo 5 — Prévia Proxy OBRIGATÓRIA, depois Final Full HD (`-14 LUFS`)
**Regra do usuário:** nunca renderizar o full como primeira passada. Primeiro a prévia proxy (Short `--proxy` 540x960; longo 960x540), QA nela (`qa_render.py` + contact sheet), corrigir, e só então o full. Correção achada depois do full = refazer só o trecho afetado e emendar, nunca o vídeo inteiro.
- **Proxy leve para aprovação rápida (`540x960` @ 24 fps):**
  ```powershell
  python "C:\Users\SEU_USUARIO\.claude\skills\short-3d-narrado\scripts\render_hybrid_short.py" --html scene.html --duration <DUR> --proxy --audio audio/narration_full.wav --ass audio/subtitles.ass --out out/preview_short.mp4
  ```
- ** Versão Final Full HD (`1080x1920` @ 30 fps, H.264 `crf 17`, `-14 LUFS`):**
  ```powershell
  python "C:\Users\SEU_USUARIO\.claude\skills\short-3d-narrado\scripts\render_hybrid_short.py" --html scene.html --duration <DUR> --audio audio/narration_full.wav --music audio/music.wav --sfx audio/sfx.wav --ass audio/subtitles.ass --out out/Short_FINAL.mp4
  ```

### Passo 6 — QA do render final (obrigatório antes de entregar)
```powershell
python "C:\Users\SEU_USUARIO\.claude\skills\short-3d-narrado\scripts\qa_render.py" out/Short_FINAL.mp4 --cover 2
```
Checa abertura (movimento nos 2 s após a capa, primeiro som < 1 s), trechos parados > 3 s, preto no meio, loudness -14 LUFS / true peak ≤ -1 dBTP e resolução. **ERRO bloqueia a entrega**; AVISO se corrige ou se explica ao usuário. Depois, a crítica por contact sheet da seção 8 de `craft-movimento-e-qualidade.md`.

## Lições do longo Abu Dhabi 2021 (correções do usuário, 10/12/2026)
- **Pista seca sem espelho:** em cena de pista, esconder o `addReflectiveFloor` e usar asfalto PBR real (`chaoPBR(stage, 'asphalt_02', { largura: 12.2, comprimento: 420, ladrilho: 3.5 })`) + faixa escura de borracha no traçado. Reflexo só em chuva, garagem e estúdio.
- **Carros girando juntos (turntable/estúdio):** nunca girar cada carro no próprio eixo; girar o par como bloco (rotacionar as posições junto com o ângulo). A trava anti-sobreposição precisa considerar a rotação (retângulos orientados, função `obbHit` em `D:\Alem-do-Grid\Projetos\abudhabi-2021\_ad_k3.js`), não só dx/dz.

## Boca sincronizada (lip-sync) e vida nos bonecos (11/12/2026)
- Regra do usuário: **personagem que fala na cena mexe a boca** (citação, rádio, entrevista, diálogo).
- Motor: `createBeanCharacter2D(...).redraw({ talk: 0..1, viseme: 'a'|'o'|'e'|'m' })`. `talk > 0` troca a boca da expressão por boca aberta com dentes e língua; `viseme` muda o formato (a aberta, o redonda, e larga, m fechada).
- Gerador (`build_scene.py` do projeto `D:\Alem-do-Grid\Projetos\hamilton-abudhabi-2021-short`): tira o envelope de volume da narração a 60 Hz (`__ENV__`) e os visemas por vogal de cada palavra do `words.json` (`__VIS__`). Na cena, `talkState(t, [ini, fim])` dá `{talk, viseme}` só dentro da janela de fala, com abertura em 4 poses fixas (0, 0,35, 0,7, 1), como em animação de verdade.
- Janela de fala: do início da primeira palavra da citação ao fim da última (`A(...)` e `E(...)` no `_shots.py`).
- Rádio: as falas de rádio passam por filtro de rádio na própria narração (`audio_stems.py` do mesmo projeto: banda 300–3200 Hz, saturação, chiado) + `hud.showRadio(nome, frase, t, cor)` + bip antes.
- Vida: o helper `char()` faz respiração (escala Y ±1,2 %), balanço leve e gesto do braço enquanto fala; `put()` dá vibração de suspensão em velocidade.
- Modelos prontos no visual novo: Schumacher Mônaco 2006 (porto, grampo, comissários), Hamilton Abu Dhabi 2021 (Yas Marina à noite com LED, Safety Car, pit stop com troca de pneus, direção de prova, rádio, fogos), Panis Mônaco 1996 (pista molhada com chuva e spray, caos, quebras). Liveries 1996 novas em `f1_period_cars.js`.
- Narração: a capa de 2 s exige `narration_pad.wav` (2 s de silêncio antes); o `audio_stems.py` gera.

## Pista com traçado real, ritmo rápido e bonecos novos (13/12/2026, Short Damon Hill Hungria 1997)

- **Traçado real:** `templates/real_track.js` → `buildRealTrack(THREE, csv)`. CSV da linha central do banco TUMFTM (`https://raw.githubusercontent.com/TUMFTM/racetrack-database/master/tracks/<Pista>.csv`, ex.: Budapest, Monza, Spa, Silverstone, Interlagos = SaoPaulo, Montreal, Suzuka...). Salvar em `assets/` do projeto (o servidor só enxerga a pasta do html). Dá: asfalto LISO (sem rachaduras; pedido do usuário) com desgaste suave, faixa de borracha no traçado ideal, marcas de freada antes das curvas, zebras, brita, grama cortada, guard-rail, árvores, colinas, prédio dos boxes, arquibancada, grid pintado e linha de chegada em s = 0. API: `T.pos(s, lat)` → `[x, z, yaw]` (carro no padrão do motor), `T.racing(s)`, `T.drawMap(ctx,w,h)` (minimapa 2D com o trajeto real), `T.WL/WR` (larguras), `T.bounds`. Drone do circuito inteiro: `camera.far = 5000`.

- **Relevo e opções novas do traçado real:** `opts.heightAt(s)` (metros; pista, grid e chegada seguem a subida, `T.y(s)` devolve a altura), `opts.noGrass`, `opts.noGravel`. `T.WL/T.WR` são ARRAYS por amostra: use `T.WL[Math.floor(s / T.length * T.N)]`, nunca `T.WL[0]`.
- **Mônaco real (cidade inteira):** `templates/monaco_real.js` → `await buildMonacoReal(THREE, { stage })` devolve `{ group, T, S, meta, ground(x,z), inTunnel(s), update(t), sea, ARM }`. Precisa dos assets gerados por `prep_monaco.py` + `osm_parse.py` (projeto `D:\Alem-do-Grid\Projetos\senna-loop-monaco-1988`, copiar a pasta `assets/`): linha central GeoJSON mc-1929 com relevo EU-DEM (6,5 m na largada, 42 m no Cassino), 2400 prédios OSM com fachadas belle époque/clássicas/modernas, porto com iates, túnel com luzes, guard-rail duplo, calçadas, palmeiras, arquibancadas e boxes. `S` = posição das curvas (sainte_devote, beau_rivage, massenet, cassino, mirabeau, loews, portier, tunel, chicane, tabac, piscine, rascasse, noghes). Sentido horário; curva à direita = lado de dentro com lat negativa.
- **Carros 1988:** `templates/f1_1988_cars.js` → `build1988Car({ team: 'mp44'|'ferrariF187'|'lotus100T'|'williamsFW12', number, helmet: 'senna'|'prost'|'berger' })`. MP4/4 fiel (chevron vermelho/branco, asa com faixa, capacete Senna amarelo/verde/azul). Mesma interface do 1979 + `setDamage(0..1)`. `rotation.order = 'YXZ'` (inclinação na subida: `rotation.x = -atan(declive)`).
- **Não usar `asphalt_02`** (textura com rachaduras) em pista de corrida.
- **Ritmo (estudo do viral do Rosberg, 398 mil views):** o viral fala 2,7 palavras/s; o usuário pediu mais rápido: pausas ≤ 0,35 s (`apertar_pausas.py` do projeto hill-hungria-1997, SEM acelerar a fala: o usuário reprovou x1,08 como "speedrun"; alvo ~2,8 palavras/s, só pausas > 0,35 s encurtadas), GAP entre cenas 0,18 s, um plano a cada 1,5–3 s, cada frase com cenário/objeto literal novo (garagem, escritório com contrato + carimbo, placar, minimapa, contador de voltas, câmbio).
- **Carros:** pintura com verniz (MeshPhysicalMaterial clearcoat) e fibra de carbono em sarja; use `aplicarHDRI(..., 'kloofendal_43d_clear_puresky')` para os reflexos. Livery nova `arrows1997`.
- **Bonecos:** luvas redondas (`opts.glove`), botas com volume, macacão com sombreado lateral e gola.
- Punch-in de 4 quadros em cada corte (no `renderMain` do projeto hill-hungria-1997).

## Bonecos 3D toon (padrão desde 14/12/2026, referência: perfil "Historinhas em 3D")
O usuário pediu bonecos "mais 3Dzinho" a partir de agora. Use [`templates/toon_character_3d.js`](./templates/toon_character_3d.js) → `createToonCharacter3D(opts)` no lugar de `createBeanCharacter2D`: mesmas opções (`skin`, `hairStyle`, `hairColor`, `faceShape`, `nose`, `flag`, `suitPrimary/Secondary/Stripe`, `heightMeters`, `glasses`) e o mesmo `redraw(state)` (`expr`, `blink`, `armL/armR`, `walk`, `talk`, `tears`, `bandage`, `cap`, `holdingTrophy`), então as cenas antigas trocam só o construtor. Opções de fidelidade (dez/2026): `hairStyle:'senna'`, `nose:'senna'|'prost'|'roman'`, `browY`, `lipColor`, `suitChevron` (o "^" da McLaren), `outfit:'shirt'` + `pants` (chefe de equipe/mecânico), `headset` (aparece com `redraw({headsetOn:true})`). Receitas Senna/Prost/Ron Dennis em `senna-loop-monaco-1988/scene_template.html`. Para encarar câmera lateral: `rotation.y = yaw + π/2`.
- Visual: cabeça esférica grande, olhos-bola com pálpebra 3D, nariz redondo, lábios vermelhos, cabelo em calota com mechas, membros cilíndricos articulados, `MeshToonMaterial` com gradiente suave + contorno preto (casco invertido).
- Novo: `beard: 'full'|'moustache'|'goatee'` ou `stubble: true` (conferir na foto se o piloto tem barba **naquele ano**), `helmet: { base, band, top, stripe, pattern: 'oar'|'arrow', number }` com `redraw({ helmetOn: true })` (viseira escura reflexiva) ou `helmetInHand: true`, `elbowL/R`, `headYaw`, `headTilt`, `look`.
- Penteados: `side_part`, `swept`, `fringe`, `receding`, `buzz`, `curly`, `balding_grey`, `long`, `braids`.
- Teste e prévia: `D:\Alem-do-Grid\Projetos\_teste-bonecos-3d\scene.html`.
- Cuidados: a parte escondida do cabelo fica em 0,78R (em 0,9R o contorno fura a pele); gradiente com `LinearFilter` (com `NearestFilter` aparecem manchas em degraus na pele).

## Realismo de cenário e som real (21/12/2026, Shorts Verstappen Espanha 2016 e Senna Suzuka 1988)
Pesquisa completa em `D:\Cloude\pesquisa-producao-2026-12-21\` (cenarios-e-pistas.md, audio-motor-trilhas-vozes.md, ideias-conteudo.md).
- **Pós-processo** `templates/realismo.js` → `criarRealismo(renderer, scene, camera, W, H, { ao, mb, grade })`: motion blur por acúmulo (8 sub-quadros só no full; prévia proxy = 1), GTAO (intensidade ≤ 0,8 por causa dos bonecos), correção de cor sem bloom. Integração pronta no `scene_template.html` do projeto `senna-suzuka-1988` (`REAL.render(t, poseAt)`; `poseAt` nunca atravessa o corte do plano; só planos `race` usam blur).
- **Pista vestida** `templates/extras_pista.js` → `await vestirPista(THREE, TR, { tex: 'assets/tex', pneus, alambrado, placas: 'anos70|anos80|anos90', passarela, grama })`: asfalto/brita/grama PBR (copiar `assets/tex` de `D:\Cloude\referencias-skills\2026-12-21\cenarios\demo\assets\tex`), muro de pneus, alambrado e placas com marcas fictícias.
- **Ponte em traçado que cruza** (Suzuka): `heightAt` com lombada cosseno de 7,5 m em ±260 m do cruzamento; `onT` usa `TR.y(s)`.
- **Chuva**: `p.rain` no plano `race` → `rain_storm`, céu cinza (`RAINBG`) e riscos presos à câmera (`RAIN`/`updRain`).
- **Som real** `scripts/f1_audio_kit.py`: `passby()` com Doppler físico + reverb de arquibancada, `sample_engine()` com sample CC0 de F1 real (`D:\Cloude\referencias-skills\2026-12-21\audio\freesound_cc0\`, licenças em LICENCAS.txt), `onboard()`, `master_voice()` (EQ, de-esser, -14 LUFS). No `audio_stems.py` dos dois projetos, `pass_by`/`onboard`/`impact`/`screech`/`crowd` foram trocados pelas versões reais. Narração final = `audio/narration_master.wav`.
- **Pronúncia**: evitar "Prost" no fim de frase/antes de vogal (vira "Prósto"); "é em descida" vira "indecida" (usar "é numa descida"); "grid" vira "grito".

## Bonecos de blocos estilo avatar + suspense (21/12/2026, referência: reel "Cidade de Blocos")
- Módulo `templates/blocky_character_3d.js`. A função `createBlockyCharacter({ skin, eyeColor, lashes, hair:{style:'messy'|'spiky'|'long'|'bob'|'ponytail'|'bun', color}, top:{type:'hoodie'|'jacket'|'dress'|'tshirt', color, color2}, pants, shoes, heightMeters })` cria um avatar de blocos próprio, sem asset do Roblox: cabeça arredondada, rosto de anime desenhado em canvas e cabelo em mechas.
- `pose({ t, walk: c.walkPhase(dist), walkAmt, sit, armL/armR, elbowL/R, armLOut, head:{yaw,pitch,roll}, expr, talk, viseme, look:[x,y], blink })`.
  - Expressões: `neutral, calm, happy, worried, scared, sad, suspicious, shocked, blank`.
  - Piscar automático.
- Sombra que se descola do personagem: `createShadowDecal(renderer, scene, centro, tamanho, { opacity, wallZ? })` + `flattenToGround(rig, dirLuz)`. É um segundo boneco desenhado numa máscara, que fica com cor uniforme. Ele pode parar, atrasar (`pose` com `t - 0.5`) ou inclinar a cabeça sozinho. Na parede, use `wallZ` sem achatar.
- Lições de luz:
  - No three r160 não existe `scene.environmentIntensity`. O RoomEnvironment deixa tudo leitoso, então baixe o `envMapIntensity` material por material conforme o clima (noite 0,05; tarde 0,35).
  - Chão gigante da rua atravessa os cenários internos colocados em x = 100 e 200: limite o tamanho dele.
- Legenda palavra por palavra no `top: 75%`. A 64% ela cobre a boca nos closes.
- Projeto modelo: `D:\Suspense Blocos\01 - A sombra que ficou` (`scene.html`, `scripts/montar_audio.py` corta um áudio único do ElevenLabs nos silêncios, `scripts/som.py` sintetiza ambiente, grave e tique-taque).
- O `render_hybrid_short.py` agora espera até cerca de 90 s pelo `__ready`, porque cenas com muitos .glb demoram a carregar.

- **Mix (lição 21/12):** nunca mixar com ganho fixo sobre faixas normalizadas no pico; os efeitos ficaram acima da voz. Usar `scripts/mixar.py` do projeto "A sombra que ficou": voz a -16 LUFS, teto por janela de 1 s (música -9 dB e efeitos -10 dB abaixo da mediana da voz), ducking ratio 6 e loudnorm em 2 passadas. O vento contínuo é o que mais pesa.

### Cidade de blocos + contorno toon (21/12/2026)
- `templates/blocky_city_3d.js` (`createCity`): bairro procedural juntado em poucas malhas (render a ~16 fps em 1080p com cerca de 75 casas). Inclui:
  - casas com janelas de verdade: moldura saliente, travessa, peitoril, cortina, persiana e floreira;
  - telhado de duas águas com beiral, alpendre, garagem, cerca e cerca viva, caixa de correio e piscina nos fundos;
  - ruas com calçada e meio-fio, vãos nos cruzamentos (`gaps`), faixas, postes (`lampOffset`, `lampSkip`) e árvores com vento no shader;
  - montanhas e prédios ao longe;
  - `setNight()`, que acende cerca de 45% das janelas e os postes;
  - janela com material próprio (`mat: 'heroi'`) para a luz controlada da casa principal.
- `templates/toon_outline.js` (`addOutline`): contorno preto de espessura constante em pixels, que some com a distância. Ignora rostos e decalques (transparentes ou MeshBasic).
- Boneco: respiração visível, troca de peso, balanço dos braços, caminhada com mais balanço e cabeça e mão gesticulando quando `talk > 0`. Para estátua (sombra parada), usar `idle: 0`; para desligar o gesto, `gesture: false`.
- Exemplo completo: `D:\Suspense Blocos\01 - A sombra que ficou\cidade_sombra.js` + `scene.html`. A abertura é aérea, com o drone descendo por cima da RUA (por cima das casas, a câmera atravessa telhados), usando `sombraArea(80)` só nesse plano e escondendo as nuvens.
- Cuidados:
  - A calçada tem 0,10 m de altura: decalques de sombra vão em y 0,112 e personagens em y 0,1.
  - Câmera dentro de lote bate em cerca ou caixa de correio; colocar a câmera na calçada.
  - Ponto de vista da janela: conferir o alpendre embaixo.
- Referência de estilo: @itsbuthers, criador brasileiro do formato "Nessa cidade...". Estudo em `D:\Cloude\estudos\itsbuthers`.
- **Deitado → sentar (21/12):** nunca girar o group pelos pés, porque o corpo sobe como uma tábua. Girar o tronco em torno do QUADRIL: `th = -PI/2*(1-u)`, `position = quadril - (0, h*cos th, h*sin th)` com `h = hipHeight`, e `legL = legR = -PI/2*u` para as pernas ficarem deitadas. Somar o apoio das mãos (`armL/armR` negativos). Placa aditiva de "feixe de luz" entre a câmera e o boneco desbota tudo: deixá-la fora da linha da câmera.

### Legenda/CTA: prévia ≠ final (21/12/2026)
O `--proxy` renderiza a 540 px de largura: CSS em px fixo sai com o DOBRO do tamanho na prévia. Sempre envolver legenda e CTA numa camada `#ui{position:absolute;left:0;top:0;width:1080px;height:1920px;transform-origin:0 0}` e, antes do `__ready`, `ui.style.transform = \`scale(${innerWidth/1080})\``. Nunca usar `zoom` no body (encolhe o canvas 3D). Tamanhos aprovados: legenda 128px com contorno de 19px; CTA 104px/64px.

### Eco de vale natural (21/12/2026)
`aecho` com atrasos curtos (110/260/430 ms) soa robótico (reprovado). Eco de verdade = voz "longe" (highpass 300 + lowpass 3400) + convolução com resposta de vale sintética: cauda difusa de ruído (decai ~0,55 s) + reflexos do penhasco em 0,42/0,86/1,32/1,8 s, cada um um burst de 30 ms cada vez mais abafado. Normalizar por loudness DEPOIS da convolução (pico sobe sussurros acima da narração). Código: `D:\Suspense Blocos\02 - O eco atrasado\scripts\montar_audio.py` (ir_vale/vale).
Objeto que o personagem manipula (vaso, porta) nunca no mesh mesclado da cidade: criar como grupo móvel com pivô na quina certa.
