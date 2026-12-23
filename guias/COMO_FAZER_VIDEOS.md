# Como fazer os vídeos com o Claude

Este guia mostra o caminho que funciona na prática, aprendido em dezenas de Shorts e vídeos longos. Serve para você e para o Claude.

---

## 1. Programas que você precisa ter

| Programa | Como instalar | Usado em |
|---|---|---|
| Python 3.12+ | python.org (marque "Add to PATH") | Quase tudo |
| FFmpeg | `winget install ffmpeg` | Edição, legenda, áudio, render |
| Node.js LTS | `winget install OpenJS.NodeJS.LTS` | HyperFrames, Cinetic, Remotion |
| Google Chrome | normal | Render dos Shorts 3D (Three.js) |
| yt-dlp | `pip install yt-dlp` | Estudar canais de referência |
| faster-whisper | `pip install faster-whisper` | Transcrever e gerar legendas |
| Blender (opcional) | blender.org | Skill `blender-3d` |

Dica: peça ao Claude "confere o que falta instalar para as skills de vídeo". Ele testa e instala.

---

## 2. O fluxo de um vídeo, do zero ao postado

### Passo 1: tema e referência
- Escolha o tema. Antes, confira se você já não fez um vídeo parecido.
- Achou um canal que você quer usar de modelo? Peça: **"Estuda o canal X"** (skill `estudante-de-canal`). Ele baixa alguns vídeos e tira a fórmula: duração, ritmo de cortes, estilo de legenda e estrutura do roteiro.
- Aprenda com o estilo, **não copie** personagens, arte ou roteiro de ninguém.

### Passo 2: roteiro
- **Shorts (até 60-90 s):** gancho forte nos 2 primeiros segundos, uma ideia só, frases curtas, final com chamada para comentar.
- **Vídeos longos:** estilo explicativo, como uma aula boa. Contexto, depois o problema, a virada e a conclusão.
- **Fidelidade:** fatos reais têm que estar certos (datas, nomes, quem fez o quê). Peça para o Claude pesquisar antes de escrever.
- **Ordem da chamada final nos Shorts:** primeiro a pergunta para comentar, depois "o vídeo completo está embaixo do título".

### Passo 3: narração
- Use o **clonador de voz** desta pasta (veja `clonador-de-voz/COMO_CLONAR_VOZ.md`).
- Gere **uma cena por vez** e ouça tudo. Palavra pronunciada errada? Escreva do jeito que se fala ou troque o seed.
- Tenha versões da voz por emoção (calmo, animado, suspense) e use a certa em cada cena.
- O Claude pode gerar a legenda palavra por palavra a partir da narração (faster-whisper).

### Passo 4: imagem
Escolha um caminho:
| Quero... | Skill |
|---|---|
| Editar gravação minha (corte, legenda, zoom) | `editor-de-video` |
| Animação 2D + 3D narrada | `short-3d-narrado` ou `cartoon-3d-short` |
| Texto animado, gráficos, títulos | `hyperframes`, `motion-graphics` |
| Clipes gerados por IA | `geradores-flow-muse`, `muse-edicao-cinetic` |
| Recriar o estilo de um vídeo que gostei | `reverse-any-video`, `style-sampling` |

### Passo 5: prévia antes do render final (MUITO importante)
- **Sempre** peça primeiro uma **prévia em baixa qualidade** (proxy). Ela fica pronta em minutos.
- Assista inteira, ou peça ao Claude para tirar quadros a cada meio segundo e conferir.
- Só depois de aprovar, renderize em qualidade total.
- Se achar um erro depois do render final, refaça **só o trecho**, não o vídeo todo.

### Passo 6: conferência de detalhes (QA)
Coisas que mais escapam:
- objetos ou personagens **atravessando um ao outro** (dois carros no mesmo lugar, por exemplo);
- peças faltando nos closes (roda sem aro, rosto sem detalhe): **amplie e olhe de perto**;
- personagem falando com a **boca parada**: a boca tem que mexer junto com a fala;
- legenda tampando algo importante ou saindo da tela;
- texto em outra língua ou com erro de digitação;
- o chão ou o cenário "acabando" no meio da cena.

Depois de mudar a câmera de um plano, renderize esse plano de novo e confira.

### Passo 7: thumbnail
- Skill `criador-de-thumbnail`: frame nítido ou foto real, rosto com expressão forte e texto grande com borda e sombra.
- Escreva o texto por extenso, poucas palavras e legível no celular.

### Passo 8: postar e limpar
- Revise o arquivo final antes de postar.
- Depois de entregar, apague o que dá para gerar de novo (renders de teste, takes descartados, WAVs temporários). Mantenha os scripts e os takes escolhidos. Isso evita encher o disco.

---

## 3. Regras de ouro

1. **Prévia leve primeiro, render pesado depois.**
2. **Ferramentas que gastam crédito** (Flow, ElevenLabs, geradores pagos): o Claude gera opções, **para e espera você escolher**. Nunca anima nem gera mais por conta própria.
3. **Fiel à realidade:** nomes, logos, cores e datas certos quando o tema é real.
4. **Personagem falando = boca mexendo.** Personagem parado = respirando e com pequenos gestos.
5. **Uma coisa nunca atravessa a outra.**
6. **Original sempre:** nada de copiar vídeo, personagem ou arte de outro canal.
7. Peça para o Claude **salvar na memória** o que deu certo e o que deu errado. Assim ele não repete o erro no próximo vídeo.

---

## 4. Frases prontas para pedir ao Claude

- "Estuda o canal @exemplo e me diz a fórmula dos Shorts dele."
- "Escreve um roteiro de Short de 60 segundos sobre [tema], com gancho forte."
- "Narra esse roteiro com a voz joao_animado, uma cena por vez, e gera a legenda."
- "Faz um Short 3D narrado sobre [tema]. Primeiro a prévia em baixa qualidade."
- "Edita esse vídeo: tira os silêncios, coloca legenda e exporta em 9:16."
- "Faz 3 opções de thumbnail para esse vídeo."
- "Confere o vídeo quadro a quadro e me lista os problemas."
