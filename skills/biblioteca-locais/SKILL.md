---
name: biblioteca-locais
description: >
  Biblioteca local de cenários 3D gratuitos (CC0) para as animações Three.js: 28 céus HDRI reais
  (pista de dia, chuva, noite, pôr do sol, box/garagem, galpão, hangar, estúdio, cidade, floresta,
  igreja), 16 chãos e paredes PBR (asfalto, concreto, madeira, grama), 17 objetos Poly Haven e 807
  peças low-poly Kenney (kit de corrida com box, arquibancada e pórtico; cidade; carros; natureza;
  móveis), mais 25 "locais prontos" montados com uma chamada. Use sempre que uma cena 3D precisar
  de um lugar (pista, box, garagem, cidade, estúdio, igreja, floresta, casa) ou de céu, iluminação
  realista, chão com textura ou objetos de cenário, nos Shorts do Além do Grid, cartoon-3d-short,
  canal stickman ou Grace for Today. Também para baixar novos céus, texturas e modelos.
---

# Biblioteca de locais 3D

Arquivos em `D:\Cloude\biblioteca-locais` (407 MB, tudo CC0, uso comercial liberado, sem crédito obrigatório).

- `catalogo.json`: tudo o que existe, com o uso de cada item em português. **Leia este arquivo (ou um trecho com grep) para escolher**; não liste as pastas.
- `galeria.html`: prévias visuais de locais, céus, chãos e peças dos kits. Abra no navegador para mostrar opções ao usuário.
- `exemplo/scene.html`: cena testada com 4 locais (pista, box, cidade com chuva, igreja) e carro F1.

## Como usar no motor (short-3d-narrado)

O `render_hybrid_short.py` serve a biblioteca em `/__locais__/` (variável `BIBLIOTECA_LOCAIS` troca a pasta). As funções estão em `/__skill__/locais.js`:

```js
import { montarLocal, aplicarHDRI, chaoPBR, carregarModelo } from '/__skill__/locais.js';

const stage = createCorridaStage();
await montarLocal(stage, 'box_f1');                    // mood + céu + chão de uma vez
// ou peça por peça:
stage.setMood('rain_storm');                           // setMood ANTES do HDRI (ele pinta o fundo)
await aplicarHDRI(stage, 'metro_noord', { desfoque: 0.1 });
chaoPBR(stage, 'asphalt_02', { largura: 80, comprimento: 200, ladrilho: 4, cor: 0x888888 });
stage.addReflectiveFloor({ opacity: 0.45 });           // chuva: reflexo por cima do asfalto
await carregarModelo(stage, 'kenney/racing-kit/pitsGarage', { altura: 5, posicao: [-8, 0, -6] });
await carregarModelo(stage, 'polyhaven/Barrel_01', { altura: 1, posicao: [3, 0, -2] });
```

- `aplicarHDRI`: substitui o `RoomEnvironment` genérico; metais, viseiras e carros passam a refletir o lugar real. `fundo: false` só ilumina (para manter fundo de cor sólida). `desfoque` 0.05 a 0.25 imita profundidade de campo e esconde que o céu é uma foto.
- `chaoPBR`: `ladrilho` é o tamanho real de uma repetição em metros (asfalto ~4, piso/madeira ~2, grama ~6). `cor` escurece (chão molhado `0x888888`).
- `carregarModelo`: já entrega no contrato do motor (1 unidade = 1 m, base em y = 0, centrado, sombras). Use `altura` em metros. Mesmo arquivo carregado várias vezes usa cache.
- Os carregamentos são assíncronos: monte tudo **antes** de `window.__ready = true`, nunca dentro de `renderAt`. Para trocar de local durante o vídeo, carregue todos no início e alterne `grupo.visible`, `scene.background` e `scene.environment` (ver `exemplo/scene.html`).

## Locais prontos (`montarLocal`)

Pista: `pista_dia`, `pista_sol_forte`, `pista_chuva`, `pista_tempestade`, `pista_noite`, `pista_por_do_sol`, `estrada_campo`.
Interiores: `box_f1`, `garagem`, `garagem_claraboia`, `estacionamento`, `galpao`, `hangar`, `estudio`, `estudio_neon`.
Cidade: `cidade_dia`, `cidade_nublada`, `cidade_noite_chuva`, `praca_noite`, `rua_por_do_sol`.
Natureza e outros: `campo_entardecer`, `floresta_neblina`, `noite_estrelada`, `igreja`, `capela`.

## Kits de peças (Kenney, `modelos/kenney/<kit>/<peça>.glb`)

- `racing-kit` (112): `pitsGarage`, `pitsOffice`, `grandStand*`, `overheadLights` (pórtico), `roadStart`, `roadStraight*`, `roadCorner*`, `barrier*`, `fence*`, `flagCheckers`, `billboard`, `tent*`, `lightPost*`, `pylon`.
- `city-kit-commercial` (41) e `city-kit-suburban` (40): prédios e casas. `city-kit-roads` (95): ruas, cruzamentos, pontes.
- `car-kit` (50): carros comuns, ambulância, polícia, caminhões (cenário de fundo, não substitui o F1 do motor).
- `nature-kit` (329): árvores, pedras, cercas, plantas, terreno. `furniture-kit` (140): sala, cozinha, quarto, escritório, bancos.

Estilo: Kenney é low-poly de cores chapadas. Combina com o estilo cartoon (cartoon-3d-short, canal stickman) e como fundo distante nos Shorts de F1. Para close-up realista, prefira os objetos Poly Haven ou os construtores do motor.

## Baixar mais

```
cd D:\Cloude\biblioteca-locais\ferramentas
python -I baixar_polyhaven.py buscar hdri stadium      # procurar (hdri | textura | modelo)
python -I baixar_polyhaven.py hdri <id> 2k             # baixar um item
python -I catalogo.py                                  # sempre depois: atualiza catalogo.json e galeria.html
```

Para guardar de vez, inclua o item em `ferramentas/manifesto.json` (com o campo `uso` em português) e, se for um local novo, no dicionário `LOCAIS` de `catalogo.py`. Modelos Poly Haven acima de 60 MB são recusados (árvores escaneadas passam de 900 MB e travam o navegador); use o nature-kit.

Outros kits Kenney: o download público é `https://kenney.nl/download-link/<hex de "assets/<nome-do-kit>">`, que devolve um JSON com `url`. Extraia só os `.glb`, a pasta `Textures/` (kits de cidade e carros dependem dela) e a `License.txt`.

## Cuidados

- Licença: Poly Haven e Kenney são CC0. Não traga modelos do Sketchfab sem checar a licença de cada um (muitos são CC-BY e exigem crédito na descrição do vídeo).
- Linha do horizonte: céus `_puresky` não têm chão, então o chão PBR acaba numa linha. Esconda com câmera mais baixa, `desfoque`, peças de fundo (arquibancada, prédios) ou neblina leve da cor do céu.
- Mantenha `--stills` antes do render final e confira o encaixe da escala das peças.
- Noite com HDRI de cidade (`shanghai_bund`): desfocado ele vira névoa dourada e tinge o asfalto refletivo (o `backgroundIntensity` não tem efeito na versão do three.js do motor). Para pista à noite, use um degradê pintado como `scene.background` e mantenha o `RoomEnvironment` padrão (testado no longo de Abu Dhabi 2021, em 10/12/2026).
