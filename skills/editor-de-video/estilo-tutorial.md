# Guia de Estilo para Tutoriais Curtos (Shorts / Reels / TikTok)

Estudo técnico e visual baseado nos canais de referência **[@MillzaaDailys](https://www.youtube.com/@MillzaaDailys)** (tutoriais rápidos de carros secretos e loot no GTA 6) e **[@DioPeluca](https://www.youtube.com/@DioPeluca)** (tutoriais de glitches e métodos de dinheiro no GTA 6), integrado ao padrão visual **Barko19**.

---

## 1. Métricas Técnicas de Ritmo e Cortes

| Métrica | @MillzaaDailys (Carros / Loot) | @DioPeluca (Glitches / Dinheiro) | Regra Recomendada para o seu canal |
| :--- | :--- | :--- | :--- |
| **Duração alvo** | ~65s a 75s (`71.2s`) | ~90s a 120s (`117.4s`) | **60s–75s** para carros/loot; até **110s** para glitches complexos |
| **Frequência de cortes** | `13.5 cortes/min` (mediana **`2.57s`**, média **`4.13s`**) | Cortes por etapa lógica | **1 corte a cada `2.5s–4.5s`** no gancho e passos; nunca deixar câmera parada > `5s` |
| **Tolerância de silêncio** | **`0.0s`** (`0` pausas > `0.3s`, `0.0%` silêncio) | Média `0.51s`, máx. `1.03s` (`10.4%`) | **Eliminar pausas > `0.35s`** na narração final; manter áudio do jogo suave sob a voz |
| **Transições** | Cortes secos rápidos + cortes fluidos | Cortes por etapa | **Esmaecer rápido (`0.30s–0.35s` via `xfade`/`acrossfade`)** entre blocos de passo |

---

## 2. Estrutura de Roteiro e Retenção

### A. Gancho dos Primeiros 0s–14s (Alta Retenção)
- **Carros / Loot (`@MillzaaDailys`):** Mostrar imediatamente **todas as recompensas** em cortes rápidos de 2–3s (veículo alvo no melhor ângulo + *"destrancado e sem rastreador"* + valor/itens extras).
- **Glitches / Dinheiro (`@DioPeluca`):** Abrir com a promessa direta + **por que esse método é melhor/mais rápido** que o antigo (ex.: *"sem precisar salvar e recarregar"*).
- **Pop-up flutuante de inspeção:** Sempre que o tutorial envolver veículo, exibir nos primeiros segundos (sobre o showcase) o **card de inspeção flutuante animado** (slide-up + fade `0.25s`) com modelo, acesso, rastreador e valor.

### B. Localização no Mapa (14s–25s)
- Mostrar o **mapa contínuo** partindo de uma referência clara (ex.: ponte/rodovia) até o zoom exato no marcador da casa/local.
- Se for área bloqueada/distante (padrão `@DioPeluca`), dar 1 dica visual rápida de como chegar.

### C. Passo a Passo Objetivo (25s–55s)
- Mostrar **somente o trajeto e interações essenciais** (cortar deslocamentos longos e nunca mostrar veículos/itens que não sejam o alvo do tutorial).
- Em glitches repetíveis, mostrar 1 ciclo completo + o ponto de reset da cena + o local de entrega/venda.

### D. Encerramento + Loop Infinito (Últimos 10s–12s)
- **Aceleração / Payoff (`7s–9s`):** Mostrar o veículo acelerando forte na avenida/ponte logo após pegar, ou o resultado final do dinheiro/glitch.
- **CTA curto (`3s–4s`)** na narração (*"Curte e segue para mais dicas de GTA 6"*).
- **Loop visual perfeito (`3.5s`):** Encerrar exatamente com os `3.5s` anteriores ao primeiro frame do vídeo, criando loop contínuo sem salto brusco quando o Short reinicia.

---

## 3. Padrão Visual, Efeitos e Enquadramento (9:16 — 1080x1920, 60 fps)

### Enquadramento e Identidade Visual (Sem Facecam)
- **Fundo:** gameplay escalada para `1080x1920` com desfoque (`gblur=sigma=28`).
- **Gameplay principal:** recorte `830x1080` (com **ajuste dinâmico de `x`** para centralizar o foco da ação/mapa/menus) escalado para `1080x1404` em `y = 258`.
- **Logo no topo:** `<pasta do canal>\logo.png`, largura `520px`, centralizada em `y = 185`, opacidade `58%` (mesmo padrão de posição/opacidade da logo `Millzaa TV`).
- **Marca d'água inferior:** `LIVE TODOS OS DIAS` / `NOITE/MADRUGADA` centralizada em `y = 1695` (`Arial Bold` `56px`, branco semitransparente com sombra sutil).

### Legendas e Callouts (quando houver narração gravada)
- **Estilo base (`#Prince` / `@MillzaaDailys`):** 2 a 4 palavras por vez, sem sobreposição, fonte bold branca com contorno preto espesso e sombra suave.
- **Destaques de cor em palavras-chave (padrão `@MillzaaDailys` / `@DioPeluca`):**
  - Valores em dinheiro (`$4.000`, `R$...`) → **Verde vibrante (`#00FF55`)**.
  - Palavras de impacto/raridade (`LENDÁRIA`, `SECRETO`, `SEM RASTREADOR`) → **Amarelo vibrante (`#FFE600`)**.
  - Palavra ativa em tutoriais de glitch (opcional, padrão `@DioPeluca`) → **Ciano (`#00E5FF`)**.
- **Callouts / Pop-ups visuais:**
  - Card de inspeção de veículos recortado do bruto em `648x486` flutuando no centro-inferior (`y = 1060`) com animação *ease-out* de entrada e *ease-in* de saída (`0.25s`).
  - Pílulas discretas de valor (ex.: `+ $2.350`) quando destacar loot/cofre, inspiradas no `@MillzaaDailys`.
