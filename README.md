# Kit Claude para Vídeos: skills + clonador de voz

Kit pronto para quem está começando a fazer vídeos (Shorts, vídeos longos, animação 2D/3D, thumbnails, narração) com o **Claude Code**. Aqui você encontra:

| Pasta | O que tem |
|---|---|
| [`clonador-de-voz/`](clonador-de-voz/) | 🎙️ **Clonador de voz offline e grátis.** Clona qualquer voz a partir de 10 segundos de áudio e narra seus textos. |
| [`skills/`](skills/) | 31 skills (habilidades) do Claude para editar vídeo, criar Shorts 3D, thumbnails, motion graphics e mais |
| [`guias/`](guias/) | Guias de como fazer os vídeos, passo a passo |
| [`CLAUDE.md`](CLAUDE.md) | Guia detalhado **para o Claude ler**: como instalar, salvar e usar tudo isso |

---

## 🎙️ CLONADOR DE VOZ: ESTÁ AQUI!

> **O clonador de voz fica na pasta [`clonador-de-voz/`](clonador-de-voz/).**
> Ele roda **no seu próprio PC**, sem internet depois de instalado, sem pagar nada e sem limite de uso.
> Guia completo, com cada passo: **[clonador-de-voz/COMO_CLONAR_VOZ.md](clonador-de-voz/COMO_CLONAR_VOZ.md)**

### Como clonar uma voz em 5 passos

1. **Instale o Python** (versão 3.12 ou mais nova) em [python.org](https://www.python.org/downloads/). Na instalação, **marque a caixa "Add Python to PATH"**.
2. **Instale o FFmpeg**: abra o PowerShell e rode `winget install ffmpeg`. Ele serve para ler mp3, m4a e vídeos e para salvar em mp3.
3. Entre na pasta `clonador-de-voz` e dê dois cliques em **`Baixar_Modelos.bat`**. Ele baixa o motor de voz (cerca de 2,8 GB). Isso só precisa ser feito uma vez.
4. Dê dois cliques em **`Abrir_Clonador_de_Voz.bat`**. Na primeira vez ele instala o que falta sozinho e depois abre o clonador no navegador.
5. No clonador:
   - clique em **Iniciar Motor** e espere ficar pronto;
   - envie um áudio ou vídeo com a voz (10 a 15 segundos, só a pessoa falando, sem música);
   - dê um nome para a voz e escreva **exatamente** o que é falado no trecho;
   - clique em **Preparar e Salvar Voz**;
   - escolha a voz, escreva o texto e clique em **Gerar Áudio**.

O áudio pronto vai para a pasta `clonador-de-voz/saidas/`.

⚠️ **Use só a sua própria voz, ou a de alguém que deixou você usar.** Clonar a voz de outra pessoa sem permissão pode ser crime e viola as regras do YouTube.

---

## Começo rápido: instalar as skills no Claude

1. Baixe este repositório: botão verde **Code → Download ZIP** e extraia. Quem usa git pode rodar `git clone`.
2. Abra o **Claude Code** dentro da pasta extraída.
3. Diga para ele:

   > **Leia o CLAUDE.md deste repositório e instale tudo para mim.**

   O Claude lê o guia, copia as skills para o lugar certo (`C:\Users\SEU_USUARIO\.claude\skills\`), confere o que falta instalar (Python, FFmpeg, Node) e prepara o clonador de voz.

Se preferir instalar as skills na mão, dê dois cliques em **`instalar_skills.bat`**.

Depois de instalar, feche e abra o Claude Code de novo. A partir daí basta pedir em português normal:

- "Edita esse vídeo e coloca legenda": usa a skill `editor-de-video`
- "Faz uma thumbnail para esse vídeo": usa `criador-de-thumbnail`
- "Cria um Short narrado em 3D sobre..." usa `short-3d-narrado`
- "Narra esse texto com a minha voz": usa o clonador de voz

Para fazer vídeos, veja **[guias/COMO_FAZER_VIDEOS.md](guias/COMO_FAZER_VIDEOS.md)**.

---

## Lista das skills

| Skill | Para que serve |
|---|---|
| `video` | Central de vídeo: pergunta o que você quer e escolhe o caminho |
| `editor-de-video` | Corta, legenda e finaliza vídeos pelo FFmpeg |
| `criador-de-thumbnail` | Thumbnails com frame nítido, cor, texto com borda e sombra |
| `estudante-de-canal` | Estuda um canal do YouTube e tira a fórmula: roteiro, ritmo, cortes |
| `short-3d-narrado` | Shorts narrados com bonecos em cenário 3D (Three.js + Chrome) |
| `cartoon-3d-short` | Short de história em desenho 2D dentro de mundo 3D colorido |
| `assets-3d-pbr` | Modelos 3D detalhados (carros, móveis, troféus) com material realista |
| `biblioteca-locais` | Cenários 3D gratuitos: céus, chãos, objetos (precisa baixar a biblioteca) |
| `blender-3d` | Renderização no Blender |
| `hyperframes`, `hyperframes-cli`, `hyperframes-registry` | Vídeo feito em HTML: títulos, legendas animadas, transições, gráficos |
| `motion-graphics` | Animações curtas de texto, números, logos e mapas |
| `media-use` | Conseguir música, efeitos sonoros, imagens, logos e voz |
| `reverse-any-video` | Recria um vídeo de referência como projeto editável |
| `style-sampling` | Episódio novo num estilo pronto (explicativo, true crime etc.) |
| `cinetic`, `cinetic-studio` | Kit de motion design com Remotion |
| `muse-edicao-cinetic` | Gera clipes no Muse (meta.ai) e monta com transições |
| `geradores-flow-muse` | Gera imagem e vídeo no Google Flow e no Muse pelo navegador |
| `ui-clique-motion` | Animação de interface com som de clique (sites e vídeos) |
| `pixel2motion` | Transforma um logo em SVG animado |
| `Voice1-Claudio` | Modelo de skill de narração com voz clonada (7 emoções + legenda). Adapte para a sua voz |
| `canvas-design`, `algorithmic-art`, `theme-factory`, `frontend-design` | Design: pôsteres, arte, temas, páginas |
| `webapp-testing`, `mcp-builder` | Testar páginas e criar conectores (MCP) |
| `chisle` | Deixa o Claude curto e direto, gastando menos uso |
| `prompt-cache-control` | Medidor de cache (opcional) |

As licenças de terceiros ficam dentro da pasta de cada skill (`LICENSE`).
