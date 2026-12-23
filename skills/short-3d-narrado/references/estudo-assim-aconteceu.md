# Estudo de referência: canal "Assim Aconteceu" (@Assimaconteceu-16hz), 03/12/2026

**Status:** referência para **testar no futuro**. Ainda **não** substitui o estilo Corrida Animada do canal.
O usuário vai trazer mais fontes deste estilo; acrescentar aqui o que vier.
Medido em 2 Shorts (os únicos do canal), 1080x1920 a 30 fps:
- `ND1slG_VBPw`: "E se a internet do mundo acabasse?", 51,5 s, 1.800 views;
- `rBz9CSS4lHg`: "E se os humanos desaparecessem?", 51,6 s.

Folhas de contato (2 qps, tempo carimbado), mosaico em HD e os vídeos estão em
`D:\Cloude\referencias-skills\estudos\assim-aconteceu\`.

## O que chama atenção (a assinatura)
**Personagem 2D chapado dentro de um mundo 3D low-poly com luz suave e muita profundidade de campo.**
Parece render de Blender EEVEE (luz global suave, neblina, bokeh), não WebGL cru.

## 1. Personagem (um protagonista "você", sempre igual)
- **Cabeça:** círculo preto chapado (~#0D0D14), com um leve degradê radial azul-escuro e um brilho especular fraco no alto.
  **Contorno creme fino** (~#F2E6D8, ~4–5 px em 1080) só na cabeça. A cabeça tem ~45% da largura do tronco, e o personagem inteiro tem ~2,3 cabeças de altura.
- **Rosto = só olhos.** Não há boca, nariz nem sobrancelha. A emoção vem 100% do formato dos olhos (creme ~#F2EAD8):
  ovais verticais (neutro/atento), arcos `^ ^` (feliz), arcos `‿ ‿` fechados (dormindo/satisfeito), traços `— —` (tédio/descrença),
  olhos caídos com pálpebra reta em cima (triste/preocupado), olhos em ângulo `\ /` (raiva/sarcasmo, no gancho final).
  O olho muda **em corte seco**, de um quadro para o outro, sem transição.
- **Roupa:** moletom verde-água (#2BB5A8 luz / #1E8C84 sombra), **2 tons chapados**, cordões brancos, bolso canguru, punho canelado.
  Braços são formas do moletom; mãos em luva preta de cartoon.
- **Pernas:** dois traços pretos finos (stick) com contorno creme e pés tipo "feijão". O corpo é um card 2D; os braços acenam ou apontam.
- **Figurantes:** mesmo molde, com roupa e cabelo diferentes (vestido rosa estampado, terno vinho) e olhos em outras poses. Sempre desfocados no fundo.
- **Animais** (lobos, javali) são 3D low-poly chapado, cinza, sem contorno.

## 2. Mundo 3D
- Low-poly limpo, cantos chanfrados, materiais quase foscos, poucas texturas (prateleiras com caixas coloridas, prédios com janelas emissivas).
- **Profundidade de campo forte em quase todo plano:** fundo bem borrado (bokeh grande), o personagem sempre nítido. É o que dá a cara de "caro".
- Neblina atmosférica e raios de luz (mercado, floresta). Paletas por cena, **uma por plano**:
  noite vinho/rosa com luz vermelha do roteador; azul-marinho espacial; manhã quente creme e laranja; corredor bege enevoado;
  pôr do sol roxo/rosa na cidade; noite azul; verde e dourado na floresta pós-humana.
- A luz conta a história: o roteador **vermelho → verde** no fim; a usina com tela inteira vermelha no "derretem"; a cidade apagando por blocos de janelas.

## 3. Câmera e cortes (medido)
- Planos médios de **3,96 s** (13 planos em 51 s, mediana 4,2 s) e **5,73 s** (9 planos em 51 s, mediana 5,2 s).
- Corte seco entre cenas, quase nunca dissolve. Um "flash" branco de 2 quadros quando a humanidade some (personagem vira silhueta branca).
- **Câmera sempre se mexendo devagar:** dolly-in lento no personagem, travelling lateral, pan subindo nos prédios. Nunca parada.
- Enquadramentos: close de busto (rosto grande no topo, legenda no peito), plano inteiro centralizado em corredor simétrico,
  detalhe (roteador, maquininha de cartão, garrafa), planos gerais de cidade e paisagem.
- O personagem quase sempre fica **centralizado** e **olhando para a câmera** (fala direto com o espectador).

## 4. Cards de dado (o "HUD" deles)
- Card retangular azul-marinho (#151C2E, ~90% opaco), cantos ~10 px, borda fina mais clara, no topo e centralizado (y ≈ 5–8%).
- **Número grande em serifada pesada dourada** (#F2B53A, estilo Recoleta/Young Serif), com sombra.
  Embaixo, **rótulo monoespaçado pequeno em caixa alta e espaçado** com a fonte: `USAM PIX · BANCO CENTRAL, 2024`, `PESSOAS ONLINE`, `PELA FRENTE (ESTIMATIVA)`.
- **Número contando** em tempo real (3.794.191.193 → 1.350.753.583 → 276.066.011 → 7.628.476 → 0 em ~2,5 s, desacelerando).
- **Placas diegéticas** dentro do mundo 3D: "DIA 1/2/3" (placa amarela de mercado), painel de LED "HUMANOS NA TERRA" contando até 0,
  "BOMBA 2" com a luz verde→vermelha.
- **Tags de lugar e de tempo**: pílula marrom-escura com serifada creme (`CHERNOBYL`, `100 ANOS DEPOIS`) no canto superior esquerdo;
  card verde-água `×7 LOBOS` logo abaixo.

## 5. Legendas
- Sans-serif arredondada e grossa (estilo Nunito/Baloo ExtraBold), **branca com sombra suave**, sem caixa atrás.
  **1 a 3 palavras por vez**, centralizada, fixa em **y ≈ 65% da altura**.
- **Uma palavra-chave por bloco em amarelo-ouro** (#F2B53A, o mesmo tom dos números): roteador, vermelho, acabou, bilhões, Pix, cartão, prateleira, lobos, cem.

## 6. Roteiro e áudio
- Formato **"E se...?"** em 2ª pessoa, no presente: "Você acorda.", "Você deixa uma garrafa de plástico na pia, pisca...".
  A voz começa no quadro 0. Não há capa nem título falado.
- Estrutura em ~50 s: gancho cotidiano em 1ª cena (4 s) → escala global com número → **"O que poderia dar errado?"** (virada aos ~10 s) →
  3 a 5 consequências concretas, cada uma com um dado da fonte → virada emocional ou irônica → **callback** do objeto do início
  (roteador vermelho → verde; garrafa na pia → "ainda tem 350 anos pela frente") com **piada final de 1 frase** ("Reclama que está lenta.").
- Ritmo **172–176 palavras/min** (rápido e seco), frases curtas de 2–6 palavras.
- **Só voz.** Nas pausas o nível fica em ~-46/-48 dB (sem trilha audível), e o fim tem ~1,5 s de silêncio. Loudness integrado **-15,4 a -15,7 LUFS**.
- Sem CTA falado, sem marca d'água, sem capa.

## Como usaríamos no Além do Grid (quando for testar)
- Dá para fazer no nosso motor: `createBeanCharacter2D` simplificado (cabeça preta com contorno creme, só olhos, moletom 2 tons) +
  **profundidade de campo** (Three.js `BokehPass`; ver `threejs-postprocessing` no brain) + neblina + paleta por cena.
  O plano-herói com DOF e luz de verdade pode sair do Blender (skill `blender-3d`).
- O card de dado (serifada dourada + rótulo mono com a fonte) cai bem para estatística de F1: "91 VITÓRIAS · F1, 1991–2006", com o número contando.
- As placas diegéticas (painel de LED, placa no mundo) servem para "VOLTA 1/2/3", "P14 → P1", cronômetro no muro do box.
- O formato "E se...?" ("E se o Senna não tivesse ido para a Williams?") pode ser uma série própria.
- **Manter no Além do Grid:** voz Voice1-Claudio/ElevenLabs, capa de 2 s, marca d'água e CTA, que são pedidos do usuário. Isso diverge da referência de propósito.
