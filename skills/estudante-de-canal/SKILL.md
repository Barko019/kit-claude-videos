---
name: estudante-de-canal
description: Analisa um canal do YouTube e seus vídeos/Shorts de referência via yt-dlp, FFmpeg, transcrição Python e folhas de contato em alta definição para extrair fórmula de roteiro, ritmo exato de cortes, movimentos de câmera, construção 2D/3D, HUD e legendas, atualizando os guias de estilo e skills correspondentes. Use sempre que o usuário pedir para estudar, analisar ou aprender o estilo de um canal ou vídeo de referência.
---

# Fluxo de Estudo Técnico de Canal / Vídeo de Referência

Quando o usuário enviar links de vídeos ou Shorts do YouTube para estudo de estilo:

## 1. Download Confiável no Windows (Evitando bloqueios SABR e erro 429)
1. Crie uma pasta temporária de estudo (`scratch/ref_study/`).
2. Baixe o vídeo em até `720p` combinando stream DASH de vídeo (`136`/`135`) + áudio original em português (`140-2`/`140`) **sem `--write-subs`** no mesmo comando (pois `429 Too Many Requests` nas legendas automáticas aborta o download do vídeo):
   ```powershell
   yt-dlp -f "136+140-2/135+140-2/bestvideo[height<=720]+bestaudio/best[height<=720]" --merge-output-format mp4 --write-info-json -o "ref_%(id)s.%(ext)s" "URL_DO_VIDEO"
   ```

## 2. Extração de Métricas Exatas + Transcrição Segura (Python + FFmpeg)
1. **Transcrição local sem bug do PyAV / cuBLAS:**
   - Decodifique o áudio para `float32` 16 kHz via `ffmpeg -f s16le` em memória (`np.frombuffer(..., np.int16).astype(np.float32) / 32768.0`) antes de passar ao `faster_whisper` (evita `TypeError: metadata_errors` em versões novas do `av`).
   - Use `WhisperModel("base", device="cpu", compute_type="int8")` caso `cublas64_12.dll` não esteja instalada no Windows (pois o erro de DLL só dispara ao iterar o gerador `segments`).
   - Meça: **palavras por segundo**, estrutura do gancho (`0–13 s`), pessoa narrativa (`1ª`, `2ª "Você é..."` ou `3ª`) e callback final.
2. **Folhas de Contato (40 quadros carimbados via Pillow) + Crops HD:**
   - Não dependa de `ffmpeg drawtext` sem `fontfile` no Windows (`Fontconfig error`). Extraia frames via `ffmpeg -vf fps=2` para `numpy` e monte grades `5x4` (`part1.jpg`, `part2.jpg`) carimbando o tempo `MM:SS.d` com `PIL.ImageDraw` (`C:\Windows\Fonts\segoeuib.ttf`), além de um mosaico `720p` em tamanho real dos principais detalhes (personagens, veículos, HUD, legendas).

## 3. Checklist de Disseçacão Visual (Inspecionar Mosaicos com `read_file`)
Documente com valores medidos (nunca adjetivos vagos):
1. **Personagens:** proporção cabeça/corpo, espessura e cor do contorno, sombreamento interno da pele, estilo de olhos/pálpebras/boca, roupas/patrocínios e sombra/reflexo no chão.
2. **Mundo e Objetos 3D:** nível de detalhe geométrico, reflexo planar no chão (`Reflector`), iluminação por clima (dia, chuva com spray, noite, pôr do sol) e marcos arquitetônicos.
3. **Câmera e Cortes:** duração média por plano, tipos de câmera (close 2D, nose-cam baixa, helicóptero, tabletop 3D, garagem simétrica) e onde há corte seco vs. `cross-dissolve` curto.
4. **HUD e Legendas:** cards superiores (headers inclinados, caixa de rádio com onda sonora, placares mecânicos de câmbio/pneus/posição), posição Y exata das legendas, nº de palavras por bloco e regras de destaque colorido.

## 4. Persistência nas Skills
- Se for vídeo tutorial/edição de câmera: salve em `skills/editor-de-video/estilo-tutorial.md`.
- Se for animação híbrida 2D/3D ou narrativa esportiva: atualize diretamente `skills/short-3d-narrado/references/` e o guia de identidade do canal ativo (ex.: `D:\Alem-do-Grid\Identidade\estilo-shorts-2d.md`).
