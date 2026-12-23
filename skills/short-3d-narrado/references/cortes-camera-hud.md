# Cortes, Câmera, Broadcast HUD e Legendas — Padrão "Corrida Animada"

Métricas medidas diretamente dos vídeos `wf8-Bq5qJLQ` (172 s) e `Q-d6DKobwdc` (137 s).

## 1. Ritmo de Cortes e Transições
- **Duração por tomada (corte real de câmera/cenário):** **2.5 a 5.5 segundos** (média `~3.5 s`).
- **Velocidade visual intra-plano:** a câmera **nunca congela**. Mesmo em diálogos na garagem ou no pódio, há *push-in* contínuo (`+5% a +12%`), *pan* lateral ou movimento dos carros/chuva/ondas de rádio.
- **Quando usar Corte Seco vs. Cross-Dissolve (`xfade`):**
  - **Corte Seco (`hard cut`):** 90% dos cortes — toda ação de pista, ultrapassagem, batida, reação e HUD.
  - **Cross-Dissolve curto (`6 a 10 frames` / `0.25 s`):** exclusivamente em **transições de época/memória** (ex.: quarto infantil → pista de kart; F3 → estreia na F1; garagem Toro Rosso → promoção Red Bull).

## 2. Catálogo dos 6 Ângulos de Câmera Assinatura
Alterne continuamente entre estes 6 enquadramentos (nunca repita o mesmo ângulo em dois beats seguidos):
1. **Close-Up Frontal 2D (`FOV 38°`):** rosto e tronco do piloto ocupando ~55% da altura, fundo 3D da garagem/pista suavemente contextualizado atrás (ideal para o gancho `"Você é..."` e viradas emocionais).
2. **Nose-Cam Baixa Frontal-3/4 (`FOV 42°`):** câmera rente ao asfalto apontando para o bico, asa dianteira, suspensão e capacete do piloto dentro do cockpit (altíssimo impacto para mostrar velocidade, chuva ou quebra de câmbio).
3. **Helicóptero / Chase Aérea Diagonal (`FOV 46°`):** câmera alta seguindo 2 a 6 carros contornando zebras, telas de proteção e arquibancadas lotadas (usada em largadas, ultrapassagens e batidas).
4. **Insert Tabletop 3D (`FOV 35°`):** câmera inclinada sobre mesa de madeira focando o livro aberto da FIA enquanto o carimbo vermelho bate na página, ou prateleira de troféus.
5. **Plano Simétrico de Garagem (`FOV 44°`):** letreiro luminoso da equipe no topo (`McLAREN`, `Red Bull RACING`), carro 3D ao fundo centralizado no piso espelhado e 2 personagens 2D lado a lado em primeiro plano (ex.: companheiros/rivais).
6. **Plano Emocional de Pista/Pódio:** fiscais de laranja amparando o piloto pelos ombros ao lado do carro parado, ou pódio `1 - 2 - 3` com troféu dourado erguido diante da torcida.

## 3. Kit Completo de Broadcast HUD (Zona Superior `y = 120..360 px` em `1080x1920`)
Construído em HTML/CSS/SVG nítido sobre o canvas 3D (`stage.hud` em `corrida_hybrid_engine.js`):

1. **Header Inclinado F1 (`skewX(-10deg)`):**
   - Fundo azul-marinho escuro `#0D1528`, barra inferior vermelha `#E42024` ou amarela `#FFD60A`.
   - Linha menor cinza-claro (`GRANDE PRÊMIO DE MÔNACO`, `IDADE NA ESTREIA`, `ÚLTIMA CORRIDA`) + linha principal bold gigante (`1984`, `17 ANOS E 166 DIAS`, `ABU DHABI`).
2. **Caixa de Rádio F1 TV (`📻 NOME NO RÁDIO`):**
   - Card escuro `rgba(10,15,26,0.92)` com barra vertical esquerda na cor da equipe, nome em amarelo no topo, frase entre aspas em branco bold (`“O CHECO É UMA LENDA!”`, `(gritando)`) e **14 barras de áudio animadas** pulsando em tempo real!
3. **HUD Mecânico de Câmbio (`CÂMBIO: 1 2 3 4 5 6`):**
   - Marchas quebradas recebem **`✕` vermelho** uma a uma sincronizadas com a fala, marcha restante fica destacada num quadrado amarelo (`6`), acompanhada de pill vermelha embaixo (`SÓ A 6ª MARCHA`).
4. **HUD de Pneus / Gap / Posição:**
   - Card `PNEUS DUROS VELHOS` com 4 ícones circulares de pneu;
   - Placar de distância `FALTAM 5 VOLTAS` + `+11 s` em verde/ciano ou pill vermelha `DIFERENÇA 4,7 s`;
   - Badge quadrado superior direito `POSIÇÃO` + `P14` descendo até `P1` conforme os carros são ultrapassados.
5. **Tags 3D→2D Ancoradas nos Carros (`44 HAM`, `11 PEREZ`):**
   - Pequenas etiquetas escuras com filete lateral na cor da equipe projetadas via `stage.projectToScreen(carPos + (0, 1.5, 0))`.

## 3b. Reestudo 02/12/2026 (folhas a cada 3 s dos dois vídeos): o que faltava
**Transições medidas:**
- `Q-d6DKobwdc` (Senna): 28 planos detectados, **mediana 3,5 s** (min 1,7 s). Corte seco domina.
- `wf8-Bq5qJLQ` (Verstappen): o detector de corte seco só achou 4 cortes em 172 s, mas o cenário muda a cada ~3 s. Ou seja, **a maioria das trocas é dissolve curto (~0,3–0,5 s)**, visível em 1:37, 1:40, 1:49 e 2:40. Os dois modos são válidos: corte seco em ação de pista e dissolve de 0,3–0,5 s em troca de lugar/ano. Escolher **um modo dominante por vídeo** e manter.

**Cards de HUD que faltavam no kit** (todos no topo, `y 120..360`):
1. **Placar frente a frente**: header pequeno (`CAMPEONATO · ANTES DA ÚLTIMA`) + dois blocos com filete na cor da equipe (`VER 369,5` `=` `HAM 369,5`). Serve para pontos, tempo ou votos entre dois rivais.
2. **Ano gigante solto**: `1984` em branco ~150 px sem caixa, sobre plano aéreo escurecido. Usado na ponte "você precisa voltar X anos".
3. **Pill contador colorida**: `BRASIL: 0 VITÓRIAS` em pill verde translúcida. Serve para um número que a história vai mudar.
4. **Contador sobre prateleira de troféus**: header `VITÓRIAS` + número amarelo enorme (`14`, `19/22`, `37`) que sobe enquanto a câmera desliza pelos troféus 3D.
5. **Tag de evento**: `SAFETY CAR` (amarelo, texto preto), `PNEUS MACIOS NOVOS` (pill vermelha + 4 ícones de pneu com anel colorido), `PNEUS DUROS VELHOS` (pill cinza), `ÚLTIMA VOLTA` (texto amarelo gigante sem caixa).
6. **Rádio com emoção**: além da citação entre aspas, aceita a rubrica em itálico `(gritando)` no lugar da fala, com as barras de áudio dos dois lados.
7. **Carimbo sobre a cena** (não só no livro): retângulo vermelho inclinado `O MAIS NOVO A VENCER` batendo sobre o pódio 3D.
8. **Pill cinza discreta para momento trágico**: `ÍMOLA · 1994` pequeno, cinza, sem vermelho e sem som de impacto.

**Marca do canal no cenário:** as referências colocam o nome do canal em placas de pista, pórticos e muros (`CORRIDA ANIMADA`). No nosso, usar **`ALÉM DO GRID`** nas placas: é a marca d'água natural, sem logo no canto.

**Ordem de equipe / rádio insistente** (para temas de bastidores): repetir a mesma caixa de rádio a cada volta com um contador (`1ª VEZ`, `2ª VEZ`...), câmera cada vez mais perto do capacete, e na chegada um card de diferença em vermelho (`DIFERENÇA 0,182 s`).

## 4. Legendas Dinâmicas com Destaque de Palavra-Chave
- **Cor da palavra destaque varia por vídeo** (medido): Verstappen usa **vermelho** como destaque; Senna usa **amarelo-ouro** em quase todo bloco (tema Brasil). Piloto brasileiro → amarelo dominante; vermelho só para perigo/punição.
- **Posição vertical exata:** `y ≈ 74%–77%` da tela (`MarginV = 440` em `1080x1920`) — perfeitamente visível acima do título/botão de inscrição do YouTube Shorts e abaixo do peito/rosto dos personagens.
- **Agrupamento:** **2 a 3 palavras por vez**, CAIXA ALTA, fonte `Segoe UI Black` / `Montserrat ExtraBold`, branco `#FFFFFF` com contorno escuro grosso (`8–9 px`) e sombra suave.
- **Color Pop Obrigatório:** até **1 palavra-chave por bloco** recebe cor de impacto:
  - **Vermelho `#FF2A2A`:** risco, batida, quebra, chuva, rival, punição (`BATEM`, `QUEBRA`, `CHUVA`, `11`).
  - **Amarelo Ouro `#FFD60A`:** vitória, ano, recorde, nome do herói, Brasil (`VENCEU`, `1988`, `65 POLES`, `SENNA`).
