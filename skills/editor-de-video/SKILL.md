---
name: editor-de-video
description: Edita vídeos automaticamente via terminal usando fluxo de proxy leve (áudio 16kHz e vídeo 480p) para análise/transcrição e aplica a edição final em alta qualidade no arquivo original via FFmpeg e Python. Use sempre que o usuário pedir para editar, cortar, legendar ou finalizar um vídeo.
---

# Fluxo de Edição Automática com Proxy

Antes de iniciar qualquer edição, se o usuário ainda não informou, pergunte em uma única mensagem curta:
1. Qual é o formato de saída desejado (Vertical 9:16 ou Horizontal 16:9).
2. Se o vídeo é um tutorial completo ou apenas um corte curto.

## 1. Criação de Proxies Leves (Análise Rápida)
- **Nunca sobrescreva o arquivo original.** Crie uma subpasta `temp_edit/` na pasta do vídeo.
- **Proxy de Áudio (obrigatório para corte e legenda):** Extraia imediatamente um áudio leve mono para transcrição e detecção de silêncios:
  `ffmpeg -y -i "ORIGINAL" -vn -ac 1 -ar 16000 temp_edit/proxy_audio.wav`
- **Proxy de Vídeo 480p (para análise visual ou prévia):** Se precisar inspecionar cenas visuais ou se o usuário pedir uma prévia antes do render final, gere um proxy leve:
  `ffmpeg -y -i "ORIGINAL" -vf scale=-2:480 -c:v libx264 -preset ultrafast -crf 28 -c:a aac -b:a 96k temp_edit/proxy_video.mp4`

## 2. Edição e Transcrição sobre o Proxy
1. **Modo Tutorial:** Sempre que o usuário informar que o vídeo é um tutorial, leia primeiro o arquivo `"C:\Users\SEU_USUARIO\.claude\skills\editor-de-video\estilo-tutorial.md"` (se existir) e aplique os parâmetros de margem de silêncio, ritmo de cortes e efeitos visuais definidos nele.
2. **Cortes e Efeitos Visuais:**
   - Calcule os timestamps exatos de corte usando `temp_edit/proxy_audio.wav` (via `silencedetect` ou `auto-editor`).
   - Quando o `estilo-tutorial.md` indicar cortes dinâmicos com aproximação, alterne cortes normais com **punch-in zoom** via FFmpeg (`scale=iw*1.12:ih*1.12,crop=iw/1.12:ih/1.12`).
   - Quando o estilo pedir destaque em etapas do tutorial, insira títulos limpos na tela via filtro `drawtext` especificando sempre `fontfile='C\:/Windows/Fonts/segoeuib.ttf'` no Windows (evita erro de `Fontconfig`).
3. **Legendas (estilo clássico palavra por palavra):**
   - Decodifique `temp_edit/proxy_audio.wav` para array `numpy.float32` 16 kHz via `ffmpeg -f s16le` antes de passar ao `faster-whisper` (evita erro `metadata_errors` do PyAV).
   - Envolva a iteração de `list(segments)` em `try/except RuntimeError`: tente `device="cuda"` primeiro e, se faltar `cublas64_12.dll`, recrie o modelo com `device="cpu", compute_type="int8"`.
   - Gere o arquivo `.ass` na parte inferior com estilo clássico onde cada palavra aparece/destaca conforme é falada.
   - Aguarde pelo menos 60 segundos antes de checar o status da transcrição em segundo plano para economizar tokens.
4. **Prévia (se solicitada):** Caso o usuário peça para aprovar antes do render final, aplique os cortes e legendas primeiro no `temp_edit/proxy_video.mp4`, salve como `preview_proxy.mp4` e aguarde confirmação.

## 3. Conformação e Renderização Final no Arquivo Principal
- Depois de definir todos os cortes, efeitos e legendas pelo proxy, aplique tudo **diretamente no arquivo original**:
  - **Horizontal (16:9):** Mantenha 1920x1080 (ou resolução nativa).
  - **Vertical (9:16):** Converta para 1080x1920 usando `crop=ih*9/16:ih`.
- Normalize o áudio com `-af loudnorm=I=-14:TP=-1.5:LRA=11` e exporte o arquivo final na mesma pasta do original com sufixo `_pronto.mp4`:
  `ffmpeg -i entrada_original -c:v libx264 -preset medium -crf 18 -pix_fmt yuv420p -c:a aac -b:a 192k saida_pronto.mp4`
- Apague a pasta `temp_edit/` após confirmar que o arquivo final foi gerado sem erros e informe o caminho completo.
