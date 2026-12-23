# Ofício de movimento, som e QA — o que separa "parece gerado" de "parece feito"

Destilado (dez/2026) de: `digitalsamba/agent-video-toolkit` (motion-craft, critique, timing, qc — MIT),
`haidrrrry/claude-remotion-skill` (regras de motion design), `arjun988/blender-skills` (lentes/câmera/luz).
Traduzido para o nosso motor: `window.renderAt(t)` em **segundos**, 30 fps (1 frame = 0.0333 s).
O estilo de referência do canal (Corrida Animada) **vence** qualquer regra daqui quando conflitar.

## 1. Easing por papel (nunca o mesmo ease em tudo)

| Papel do movimento | Ease | JS |
|---|---|---|
| Algo **chega** (card, personagem, carro estaciona) | ease-out de cauda longa | `outExpo = x => x>=1?1:1-Math.pow(2,-10*x)` ou `1-Math.pow(1-x,5)` |
| **Câmera**, troca de cor de fundo | ease nos dois lados | `smootherstep` / `inOutCubic` |
| **Saída**, zoom *atravessando* algo | acelera | `x => x*x*x*x` |
| Rotação de roda, barra de progresso | linear (a velocidade constante é o ponto) | `x` |

- Sempre `clamp` o progresso em `[0,1]` antes do ease (nada aparece antes da entrada nem depois da saída).
- **Um movimento = uma interpolação.** Não encadeie dois tweens para fingir um ease.
- Mola: pense na razão de amortecimento ζ. ζ≈1 não quica (HUD, legendas); 0.7–0.85 "premium";
  0.4–0.6 brincalhão (personagens 2D cartoon podem); <0.3 desenho animado. **Opacidade e cor nunca quicam.**
  ```js
  // mola amortecida analítica, determinística em t (s): ζ=zeta, w=freq angular
  const spring = (t, zeta=0.8, w=14) => t<=0?0 : 1 - Math.exp(-zeta*w*t) *
    (Math.cos(w*Math.sqrt(1-zeta*zeta)*t) + zeta/Math.sqrt(1-zeta*zeta)*Math.sin(w*Math.sqrt(1-zeta*zeta)*t));
  ```

## 2. Tempos

| Regra | Segundos | Frames @30 |
|---|---|---|
| Movimento rápido (card, punch-in de câmera) | 0.3–0.6 | 9–18 |
| Saída é 40–50% mais curta que a entrada | entrada 0.6 → saída ~0.33 | 18 → 10 |
| Próximo elemento começa quando o anterior está | 30–50% feito | |
| Stagger de letras / palavras / itens | 0.033 / 0.07–0.12 / 0.04–0.08 | 1 / 2–4 / 1–2 |
| **Segurar antes do clímax** | 0.3–0.75 | 9–22 |

- Entrada anima **2–3 propriedades juntas** (opacidade + y + escala/blur). Fade sozinho é proibido.
- **Título que pousou fica parado.** O movimento passa para câmera/fundo; nada de "respirar" texto.
- Tempo de leitura de texto na tela: **0.5 s + 0.3 s por palavra**; a última frase do vídeo ≥ 2 s.
- Varie a entrada dos textos no mesmo vídeo (palavra a palavra com blur 6px→0; cinza→tinta; linha inteira
  desfocando 8px→0; letra a letra para nome de piloto; "caça-níquel" para número de posição).
- **Contraste de velocidade:** movimento rápido → quietude total → próximo movimento. Movimento constante
  em tudo lê amador. **Sem ar morto:** > 3 s sem nada mudar só se for pausa escolhida, e com próxima ação.

## 3. Câmera (lentes de verdade no Three.js)

Use `camera.setFocalLength(mm)` (o Three já converte para FOV com filme de 35 mm) em vez de chutar `fov`.

| Sensação | mm | Uso no canal |
|---|---|---|
| Aberta, estabelecimento | 18–28 | grid, autódromo, box inteiro (cuidado com distorção nas bordas) |
| Narrativa | 35–50 | personagens conversando, garagem |
| Herói / retrato | 85–135 | close do piloto, capacete, rosto na decisão |
| Tele dramática | 150+ | carro vindo na reta (compressão), câmera de TV de pista |

- Toda câmera tem **alvo** (um `Vector3`) e move câmera + alvo com ease in-out; mudar mm durante o plano só se motivado.
- Composição: silhueta legível, espaço à frente do movimento (lead room), horizonte nivelado, primeiro plano /
  meio / fundo para profundidade, nada tangenciando a borda.
- Tremor de câmera: ruído suave em posição (onboard, batida), nunca em rotação forte.

## 4. Transições com causa (3–5 tipos por vídeo; ≤ 1/3 das emendas entre cenas são corte seco)

| Transição | Como montar no motor |
|---|---|
| **Whip** | 4–9 frames de deslocamento com blur direcional (CSS `filter: blur()` no canvas ou plano borrado); o plano novo chega borrado e foca em ~4 f |
| **Objeto vira o mundo** | um card/HUD cresce além do quadro em ~20 f; o que está em volta borra ~15 px e some em ~9 f |
| **Zoom através** | câmera vai até o objeto (~18 f) e ele escala de 8% → 250% em ~10 f com ease-in; o preenchimento dele é a cena seguinte |
| **Inundação de cor** | o herói fica; o fundo muda de cor em ~12 f (`inOutCubic`) |
| **Dip cut** | escurece 40% por 3 f e corta seco (o corte parece intencional) |
| **Íris** | `clip-path: circle()` abrindo em ~5 f a partir de um ponto (ex.: luz vermelha da largada) |

- **Corte no frame mais rápido do movimento**, com direção e velocidade iguais dos dois lados (match cut).
- Cross-dissolve só em salto de tempo (regra do estilo, já em `cortes-camera-hud.md`).

## 5. Som (metade da qualidade percebida)

- SFX de entrada começa **2–3 frames ANTES** do visual pousar (adiantado parece sincronizado; atrasado parece quebrado).
- Transição: *riser* entrando no corte, impacto grave **no** corte. Contadores (posição, volta): tique suave.
- Trilha ~-18/-19 dB sob a voz e com ducking; escolher a trilha antes quando possível e cortar na batida:
  `beatT = i => Math.round(i*30*60/bpm)/30` — calcule cada batida pelo índice, nunca somando um comprimento arredondado.
- Entrega: **-14 LUFS integrado, true peak ≤ -1 dBTP**. Voz por cena em ~-16 LUFS antes da mixagem.
- Ritmo de narração: confortável 140–160 ppm; > 170 soa corrido. Números falados contam como várias palavras
  ("2002" = "dois mil e dois" = 4) — o roteiro com muitos números fica ~20% mais longo que a contagem escrita.
- **Timeline ancorada no áudio:** gerar a voz primeiro e ancorar cada visual nos tempos reais de `timeline.json`/`words.json`
  (é o que já fazemos; nunca estimar duração antes da voz existir).

## 6. Cor e composição

- Uma cor herói (vermelho Ferrari / amarelo de destaque) em **no máximo um elemento por quadro** — o que a narração está falando.
- A paleta muda quando a **história** vira (ato), não a cada cena. Vizinhos diferem em **luminosidade**, não só matiz.
- Um ponto focal por quadro. Teste: descreva o quadro numa frase como um estranho — se precisa explicar, conserte.
- Teste mudo: sem a narração, os quadros-chave ainda contam a história?
- Vinheta sutil por cima de tudo é ok; grão no máximo ~3% de opacidade.

## 7. "Cara de gerado" — desligado por padrão
Fundo vazio escuro com coisinhas flutuando; glow/neon/lens flare/partículas decorativas; gradiente roxo/azul;
tudo centralizado; tudo entrando junto; **todo elemento entrando com fade+sobe**; texto mexendo enquanto é lido;
loops de "respirar/pulsar" no lugar de movimento; todas as cenas entrando igual; 3 cards iguais em fila.
**Exceções do canal (escolhas deliberadas, manter):** Broadcast HUD de F1 (headers, rádio, câmbio, posição) e a
marca d'água fixa no canto superior esquerdo — são parte do estilo de referência e pedido do usuário.

## 8. QA antes de entregar (obrigatório)

1. **Contact sheet** (`render_hybrid_short.py --stills` ou `qa_shots.py`, 1 quadro por plano) e crítica em passes:
   1 s de olhada (o que ficou?) · atos vs. cores · luminosidade entre vizinhos · onde está a cor herói ·
   cores fora da paleta · tamanhos de texto (≤ 5, nada < 28 px em 1080) · um elemento dominante por quadro ·
   mesmice (3 planos iguais seguidos = template aparecendo) · legível em tamanho de celular (1/3) ·
   cada quadro mostra o que a narração diz.
   Nota: design 40% · clareza 30% · ideia 20% · conteúdo 10%. Se você deu 9 para o próprio render, refaça como
   se não fosse seu (trabalho de prêmio fica em 7.5–8). Corrigir na ordem: algo falso → atos/cor → hierarquia → tipo → detalhe.
   Escreva cada problema como `t=4.2s · onde · problema → mudança exata`. Máx. 3 rodadas.
2. **Render final** → `python scripts/qa_render.py OUT.mp4 --cover 2` (abertura com movimento nos 2 s após a capa,
   primeiro som < 1 s, trechos parados > 3 s, preto no meio, -14 LUFS / -1 dBTP, 1080x1920). Erros bloqueiam a entrega;
   avisos se explicam ou se corrigem.
