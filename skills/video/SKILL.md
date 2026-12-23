---
name: video
description: >
  Hub de vídeo: editar clipe/live/Reels/Shorts (editonny + HyperFrames), criar cena de motion graphics ou
  3D, copiar/recriar um vídeo existente, fazer um episódio num estilo pronto, e conseguir mídia
  (música, voz, imagem, logo). Pergunta qual caminho antes de começar. Use quando o usuário disser
  "/video", "/editar-video", "edita esse vídeo", "clipe da live", "Reels", "Shorts", "TikTok", "vídeo de
  divulgação", "legenda animada", "vinheta", "motion graphics", "faz um vídeo", "recria esse vídeo",
  "copia esse vídeo", "episódio no estilo de", ou qualquer vídeo que precise de motion, legenda ou 3D.
---

# /video: porta única de vídeo

Nada daqui substitui as skills de vídeo; este hub só escolhe o caminho certo e carrega a skill
certa. As skills `editonny`, `hyperframes*`, `motion-graphics`, `reverse-any-video`, `style-sampling`
e `media-use` são de terceiros e continuam intactas.

## Passo 1: qual caminho

Se o pedido já deixa claro, ir direto. Senão, `AskUserQuestion`:

| Caminho | Quando | Usar |
|---|---|---|
| **Editar um vídeo gravado** | Clipe de live, Reels/Shorts, vídeo de divulgação: cortar, transcrever, legenda, áudio, cenas | `references/editar-com-editonny.md` (editonny sempre é o ponto de partida; completa com HyperFrames) |
| **Cena nova / motion graphics** | Vinheta, tipografia cinética, stat, lower-third, mapa, logo sting, até ~30 s sem locução | skill `motion-graphics` (se for longo/narrado ou não souber: `hyperframes`) |
| **Recriar um vídeo existente** | "Copia esse vídeo", rebuild de um arquivo | skill `reverse-any-video` |
| **Episódio num estilo pronto** | Collage, Finance, Science, 3D Brand, 3D True Crime | skill `style-sampling` |
| **Conseguir mídia** | Música, efeito, voz, imagem, ícone, logo, transcrição, cutout, color grade | skill `media-use` |
| **Logo animado** | PNG de logo → SVG → animação | skill `pixel2motion` |
| **Documentário narrado a partir de áudio** | Narração vira vídeo de um mundo único com câmera contínua (mesa, mapa, quadro, terminal) | `references/documentario-que-prende.md` (prompt pronto + fluxo) |
| **Short/Reels narrado híbrido 2D+3D (estilo Corrida Animada)** | Roteiro 2ª pessoa ("Você é..."), personagens 2D com vinheta + mundo 3D PBR com reflexo planar no chão, cortes 2.5–5.5 s, Broadcast HUD (rádio F1, câmbio, posição) e motor nativo Three.js + Chrome CDP GPU (zero Node necessário) | skill `short-3d-narrado` (+ `assets-3d-pbr`) |
| **Short cartoon 3D storybook (estilo Bridge)** | Narração EN contínua, mundo pintado estilo livro em Three.js + Remotion | skill `cartoon-3d-short` |
| **Plano 3D de cinema no Blender (personagem 3D, vinheta, plano-herói curto)** | Shot spec JSON → Blender 5.3 EEVEE/Cycles via agent-video-toolkit em `D:\Cloude` (~14 s/quadro 1080p) | skill `blender-3d` |
| **Assets 3D detalhados (.glb / PBR)** | Gerar/normalizar veículos, móveis e props em `.glb` via Meshy/Blender sem objetos blocados | skill `assets-3d-pbr` |

> **ElevenLabs já configurada:** para narração PT-BR com timestamps palavra por palavra + SFX usando sua `ELEVENLABS_API_KEY` (`.env` local ou global), use `skills/short-3d-narrado/scripts/elevenlabs_tts.py` (`/with-timestamps`) ou `media-use` para catálogo geral.

## Referência geral de retenção (vale para TODO vídeo)

Antes de roteirizar ou montar qualquer vídeo (Short, Reels, criador do StreamHub, cartoon 3D,
documentário), ler `references/documentario-que-prende.md`: as **6 regras de clareza** (uma ideia
por frase, nada repetido na tela e na voz, texto de enchimento vira cinza, letra legível no celular
em 1 s, menos é mais, efeito cai na palavra), roteiro em frases de 5–8 palavras, **tabela de beats
aprovada antes de renderizar**, câmera que nunca para seco, fio guia, profundidade, final "uau",
som (trilha ~20 dB abaixo, -14 LUFS) e checklist de revisão por stills. Transcrição completa do
vídeo-fonte em `references/documentario-que-prende-transcricao.md`. Marcada pelo usuário como
referência geral em 10/11/2026.

## Passo 2: vocabulário e visual

- Para prompt de vídeo por IA ou movimento de câmera em cena 3D: abrir `/referencias` → Vídeo.
- Para cor/gradiente/estilo da peça: `/referencias`.
- Identidade do usuário > padrão da ferramenta: ler `identidade/design-guide.md` se existir.

## Passo 3: executar

Invocar a skill escolhida com `Skill` e seguir o contrato dela. regras do usuário valem sempre:
original e nunca cópia de produto de terceiros; render pesa CPU/GPU, não rodar durante a live; em
overlay de OBS só `transform`/`opacity`.
