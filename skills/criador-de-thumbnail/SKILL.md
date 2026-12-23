---
name: criador-de-thumbnail
description: Cria thumbnails de alta conversão (16:9 ou 9:16) extraindo frames nítidos de vídeos via FFmpeg e aplicando tratamento de cor, vinheta, logos e texto de destaque com borda e sombra via Python (Pillow). Use sempre que o usuário pedir para criar, gerar ou fazer uma thumbnail ou capa de vídeo.
---

# Fluxo de Criação Automática de Thumbnail

Antes de gerar a imagem, confirme apenas o que não tiver sido informado:
1. Texto curto da capa (máximo 3 a 5 palavras de impacto) ou se deve sugerir com base no tema do vídeo.
2. Formato da capa: Horizontal YouTube (`1280x720`) ou Vertical Shorts/TikTok/Reels (`1080x1920`).
3. Momento específico do vídeo (timestamp) ou escolha automática dos melhores frames.

## 1. Captura de Frames (FFmpeg)
- Crie uma subpasta `temp_thumb/` na pasta do vídeo.
- Se o usuário indicar um timestamp exato (ex: `01:25`), extraia o frame em alta resolução:
  `ffmpeg -y -ss 01:25 -i "ORIGINAL" -frames:v 1 -q:v 2 temp_thumb/frame_base.jpg`
- Se nenhum tempo for informado, extraia 3 frames representativos de alta nitidez usando o filtro `thumbnail` em pontos diferentes do vídeo (`frame_1.jpg`, `frame_2.jpg`, `frame_3.jpg`) e escolha o mais expressivo ou com melhor composição.

## 2. Tratamento Visual e Composição (Python + Pillow)
- Redimensione e recorte (`ImageOps.fit`) a imagem base para `1280x720` (16:9) ou `1080x1920` (9:16).
- **Tratamento de imagem:** Aumente levemente a saturação (`Color` ~1.20), o contraste (`Contrast` ~1.15) e a nitidez (`Sharpness` ~1.15) para destacar a cena. Adicione um degradê escuro sutil na área onde o texto ficará para garantir leitura.
- **Sobreposição de ativos (opcional):** Se houver algum arquivo PNG transparente na pasta (como logo ou recorte indicado pelo usuário), posicione-o de forma equilibrada sem cobrir o foco principal.
- **Tipografia de destaque:** Use fontes nativas do Windows (`C:\Windows\Fonts\impact.ttf` ou `C:\Windows\Fonts\arialbd.ttf`). Escreva o texto em caixa alta com preenchimento branco ou amarelo vibrante (`#FFE600`), contorno preto espesso (`stroke_width` proporcional ao tamanho da fonte) e sombra projetada.

## 3. Entrega e Limpeza
- Salve o resultado final na mesma pasta do vídeo com o nome `NOME_DO_VIDEO_thumb.jpg` (qualidade 95).
- Apague a pasta `temp_thumb/` após confirmar que a imagem foi salva e informe o caminho completo no chat.
