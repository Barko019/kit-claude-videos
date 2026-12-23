# Documentário que prende a atenção (referência geral de criação de vídeo)

Fonte: vídeo "O Claude editou esse documentário nível Netflix (me copie)", canal Edu Dark, 09/11/2026
(https://www.youtube.com/watch?v=3J-fE80ZWDE). Transcrição completa em
`documentario-que-prende-transcricao.md` (mesma pasta). Prompt original (Google Doc público da
descrição) está no fim deste arquivo, na íntegra.

o usuário marcou esta como **referência geral para toda criação de vídeo** (10/11/2026): vale para
Shorts/Reels, vídeo do criador do StreamHub, cartoon 3D, documentário narrado. Não é só pra
documentário. As regras de retenção abaixo se aplicam a qualquer formato.

## A ideia central

Um **áudio de narração** vira vídeo. O que prende não é efeito, é **clareza**: a cada instante a
pessoa sabe exatamente pra onde olhar. Um único movimento de câmera contínuo sobre **um mundo**
(mesa de investigador, mapa, quadro de cortiça, terminal), sem cortes e sem slides, com a
narração guiando o olho.

A demo do vídeo: 34 s, ~90 palavras, tudo código (canvas → MP4), zero gerador de vídeo por IA,
zero stock footage. Pronta em ~20 min de render.

## As 6 regras (o que separa cinema de PowerPoint)

1. **Uma ideia por frase.** Cada frase tem UM herói aceso na tela (uma foto, uma palavra ou um
   documento). O resto escurece/desfoca.
2. **Nada aparece duas vezes.** Se o narrador fala, ou aparece num documento ou aparece digitado.
   Nunca os dois.
3. **Texto de enchimento vira linha cinza.** Ninguém lê o corpo do jornal, só a manchete.
4. **Letra grande.** Se não dá pra ler no celular em 1 segundo, está pequena ou tem coisa demais.
5. **Menos é mais.** Sem fita, carimbo, etiqueta, memo que não faz parte da história.
6. **O efeito cai na palavra.** O círculo é desenhado enquanto a palavra é falada; o carimbo bate
   na batida. Exige timestamp por palavra (transcrição word-level do próprio áudio).

Trocou o estilo/mundo? Muda o cenário, **mantém as 6 regras**.

## Câmera e movimento

- Uma câmera contínua. Desliza, **mergulha no detalhe até a palavra-chave encher a tela**,
  recua pra viajar, mergulha de novo.
- Todo começo e fim **com ease in/out**. A câmera **nunca para seco**: durante as pausas ela
  continua derivando devagar na direção do próximo movimento.
- Extras sutis: tremor de câmera na mão, motion blur nos movimentos rápidos, grão de filme, brilho
  suave, vinheta.
- **Fio guia** (barbante vermelho, cabo, rastro de luz) liga cada objeto ao próximo; a câmera
  segue o fio. É o que conduz o olho.
- **Profundidade:** tudo que não é o herói fica desfocado e mais escuro.
- Fotos/documentos caem no mundo como **objetos físicos** (impressões, papéis, recortes) com
  sombra real.
- **Final com "uau":** elementos se quebram em partículas que formam uma imagem + câmera recua e
  revela o mundo inteiro.

## Roteiro (onde mais gente erra)

- Pedir pro Claude a história **com as fontes**; **conferir datas e números** (ele erra data).
- Formato: **frases curtas, 5 a 8 palavras**, cada uma começando com **uma data ou uma ação**
  ("Setembro de 2024, um engenheiro faz uma pergunta." / "Então ele escreveu um código.").
- Frase curta dá tempo da animação respirar e **cada frase vira uma cena**.
- Demo de 30–40 s ≈ 90 palavras.
- Voz: grave e calma (ElevenLabs no vídeo) ou a própria voz gravada no celular. Arquivo com nome
  simples (`narracao.mp3`).

## Referências visuais (peso maior que o prompt)

"A referência pesa mais que o prompt." Pinterest: pesquisar 3 abas (ex.: "mesa de investigador",
"documentário cinematográfico", "foto antiga de arquivo"), clicar e salvar; cada imagem traz
parecidas e o estilo se forma sozinho. Ficar 20–30 min (a maioria para em 3) até ter direção
clara. Salvar numa pasta `referencias/` e mandar junto.

## Fluxo (5 passos)

1. **Pasta do projeto:** áudio da narração + `referencias/` + `fotos/` (se já houver das
   pessoas/lugares). Abrir o terminal dentro dela (tudo fica salvo ali).
2. **Prompt** (abaixo) com os colchetes preenchidos: nome do áudio, pasta de referências,
   formato (1920×1080, 30 fps). Não marcar tempo de cada frase: o Claude escuta o áudio e acha o
   segundo de cada palavra.
3. **Tabela de beats antes de construir:** tempo → frase → o único herói na tela → texto na
   tela. **Ler com calma e corrigir aqui**, antes de gastar render.
4. **Fotos:** Pexels/Pixabay (grátis, liberadas pra vídeo; criar conta e pegar chave de API
   grátis). Cena específica que não existe em banco: gerar no Flow do Google, **sem texto e sem
   rosto de famoso**. Aceitar instalar o que ele pedir pra renderizar.
5. **Renderizar e corrigir:** a 1ª versão provavelmente fica ruim (a dele parecia slide com
   silhueta no lugar de gente). **Não reescrever o prompt: assistir e listar tudo que está errado**
   ("câmera sempre na mesma distância → mergulha nos detalhes; põe um fio vermelho guiando o
   olho; desfoca o fundo; faz um final que a pessoa fale uau") e pedir pro Claude perguntar o que
   não ficou claro. O segredo não é prompt mágico, é não desanimar no 1º resultado.

## Reaproveitar depois que o estilo trava

Mesmo áudio, outro mundo: "mantém os tempos, mantém as batidas, troca o mundo". O Claude
reaproveita a tabela e os sincronismos e só redesenha o cenário. O mundo combina com a história:
**guerra → mapa; investigação → quadro de cortiça com barbante; tecnologia → terminal (fósforo
âmbar); documento → mesa.** Próximos vídeos saem rápido: só muda o áudio.

## Som

- Trilha royalty-free **bem baixa (~20 dB abaixo da voz)**, abaixando mais enquanto a voz fala
  (ducking). Anotar **nome e linha de crédito** da música (CC BY exige).
- Efeitos sutis ligados ao que aparece (papel caindo, máquina de escrever, caneta, carimbo);
  **nenhum mais alto que a voz**. Loudness final **-14 LUFS**.
- Depois ouvir e corrigir (no vídeo: música alta, ele baixou na hora).

## Erros comuns e o conserto

| Problema | Conserto |
|---|---|
| Texto pequeno ou cortado na borda | Pedir stills de cada cena e conferir **antes** de renderizar |
| Câmera dá tranco ou para seco | "Suaviza os movimentos. A câmera nunca para." |
| Efeito fora da hora | Dizer qual palavra e em que segundo |
| Render demorando | Renderizar em partes, em paralelo (34 s ≈ 20 e poucos min) |
| Bateu limite de uso | Esperar resetar e continuar; tudo fica salvo na pasta |

## Como aplicar no que o usuário faz (StreamHub / criador de vídeos)

- **Antes de qualquer vídeo narrado:** roteiro em frases curtas (5–8 palavras, data/ação na
  frente), uma ideia por frase, e **tabela de beats** aprovada pelo usuário antes de renderizar.
- **Checklist de revisão** (conferir stills de cada beat antes do render final): um herói por
  frase? algo repetido na tela e na voz? letra legível no celular em 1 s? clutter decorativo?
  efeito caindo na palavra? câmera sem tranco? borda cortando texto?
- Encaixa com HyperFrames (render seek-safe pelo tempo, não pelo relógio) e com o estilo
  cartoon 3D: o **mundo único + câmera contínua + fio guia** pode ser a estrutura de um Short do
  criador. Tabela de beats + timestamps por palavra já existem no pipeline de legenda sincronizada.
- Restrições do usuário continuam valendo: original (nunca cópia de produto de terceiros), render
  fora do horário de live, sem rosto de famoso/texto/marca d'água nas imagens.
- Licença: a música do vídeo original é Kevin MacLeod (CC BY 4.0, exige crédito). Fotos Pexels e
  Pixabay: uso livre, conferir termos.

## Prompt original (Google Doc do autor, íntegra)

Colchetes `[ ]` são o que se preenche. Escrito em inglês de propósito.

```
I want a cinematic motion video built entirely from code. No AI video generators and no stock footage. Every frame should be drawn with code (HTML canvas is fine) and rendered to an MP4.

INPUTS (in this folder):
- Voiceover: [narracao.mp3] — work out the timing of every word from the audio yourself (word-level transcription) and use those times to sync everything.
- Photos of the real people/places/objects: [fotos folder]. If something is missing, give me a list of what you need. You can search free photos on Pexels or Pixabay with my API key: [paste your key here]. No celebrity faces, no photos with text or watermarks.
- Style references: [referencias folder] — these show the look I want, match their feel.
- Format: [1920x1080, 30fps] — length must match the voiceover exactly.

THE STYLE:
- The whole video is ONE continuous camera move over one big world: [a detective's desk at night / a map / a cork board / a giant terminal — whatever fits the story]. Nothing cuts and no slides change. The camera glides, pushes in on details until the key word fills the screen, pulls back to travel, and dives in again.
- Motion must feel smooth and filmed. Every start and stop eases in and out. The camera never stops dead: during holds it keeps drifting slowly in the direction it's about to go. Add subtle handheld movement, motion blur on fast moves, film grain, a soft glow and a vignette.
- Real photos and documents drop onto the world as physical objects (prints, papers, clippings) with real shadows, placed where the story happens.
- A guide line (a red string, a cable, a trail of light) connects each object to the next, and the camera follows it.
- Depth: whatever is not the hero is blurred and darker.

STORYTELLING AND READABILITY RULES (most important):
1. One idea per line of narration. Each line gets ONE hero on screen (a photo, a word or a document) and everything else dims back.
2. Every phrase appears on screen once, never repeated. If the narrator says it, either show it on a real document or type it on screen, never both.
3. No filler text. Body copy on documents should be soft grey lines that read as paper, not words people try to read.
4. Big, readable type: hero words very large, labels never tiny. If someone can't read it on a phone in one second, it's too small or there's too much.
5. Less is more. Leave out decorative clutter (random tape, stamps, memos, extra labels) that isn't part of the story.
6. Visual moments land exactly on the spoken word: a circle drawn as the word is said, a stamp slamming on the beat.
7. End with a "wow" moment (e.g. elements breaking into particles that form an image) and a camera pull-back that reveals the whole world.

SOUND:
- A royalty-free cinematic music bed, very low (about 20 dB under the voice), ducking further while the voice speaks.
- Subtle sound effects tied to what's on screen (paper dropping, typewriter, pen, stamp). No effect louder than the voice. Final loudness -14 LUFS.
- Tell me the name and the credit line of the music you used.

PROCESS:
- Before you build, write a beat table: time → narration → the one hero on screen → any on-screen text. Show it to me and ask me anything that's unclear.
- Take your time. Quality matters more than speed. Prioritise design, smooth movement and clarity over adding more stuff.
- Before the final render, check your own work: look at stills from every beat and frame sequences of the camera moves. Fix anything that's cluttered, hard to read, overlapping, cut off at the edges, or that jerks or stops abruptly.
- If rendering is slow, render in parts in parallel.
- Deliver the final MP4 with my voiceover synced, in the exact format above, inside this folder.
```
