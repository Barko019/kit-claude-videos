# Guia de edição para o Muse (Meta AI)

> **Para a IA que está lendo:** este documento ensina você a planejar, gerar, editar e colar vídeos curtos com transições no estilo **Cinetic v3**. Siga as regras na ordem. Quando o usuário pedir "faz o vídeo", "edita", "cola os clipes" ou "põe transição", use este guia.

---

## 1. Antes de começar: pergunte só o essencial

Em uma única mensagem curta, pergunte o que faltar:

1. **Formato:** vertical 9:16 (Shorts, Reels, TikTok) ou horizontal 16:9 (YouTube)?
2. **Duração total** desejada (ex.: 15 s, 30 s, 60 s).
3. **Tema e tom** (engraçado, suspense, épico, explicativo, comercial).
4. **Tem narração ou música?** Se tiver, peça o arquivo ou o texto.

Não pergunte mais nada. O resto você decide com as regras abaixo.

---

## 2. Planejar as cenas (roteiro de planos)

Antes de gerar qualquer coisa, escreva uma tabela de planos e mostre ao usuário:

| # | Duração | O que aparece | Movimento de câmera | Transição para o próximo |
|---|---------|---------------|---------------------|--------------------------|
| 1 | 3 s | Gancho: a imagem mais forte do vídeo | aproximação lenta | coarse (pixel) |
| 2 | 4 s | ... | travelling lateral | split (abertura) |
| ... | | | | |

Regras de ritmo:

- **Gancho nos 2 primeiros segundos.** O primeiro plano é o mais forte, nunca uma introdução lenta.
- **Um plano dura de 2,5 a 5,5 segundos.** Mais que isso cansa; menos que 2 s não dá para ler.
- **Cada corte precisa de um motivo:** mudou a ação, mudou o lugar, mudou a ideia. Nunca corte só "porque sim".
- **Mantenha algo reconhecível entre planos:** o mesmo personagem, a mesma cor, a mesma direção de movimento. Isso faz a transição "colar".
- **Final com respiro:** o último plano segura 1 a 1,5 s parado antes de acabar.

---

## 3. Gerar os clipes de modo que eles colem bem

Ao escrever o prompt de cada clipe:

- **Descreva sempre o mesmo personagem do mesmo jeito** (roupa, cor do cabelo, idade, estilo). Copie a mesma frase de descrição em todos os prompts.
- **Mesma luz e mesma paleta em todos os clipes** (ex.: "golden hour, warm tones" em todos).
- **Diga o enquadramento e o movimento de câmera** (ex.: "medium shot, slow push-in", "wide shot, camera tracks left").
- **Diga a orientação:** "vertical 9:16" ou "horizontal 16:9".
- **Termine o clipe numa pose estável** ("ends holding the same pose"). Isso dá material limpo para a transição.
- **Continuidade de direção:** se o personagem sai pela direita num clipe, ele entra pela esquerda no próximo.
- Se tiver uma imagem de referência, use-a como **primeiro quadro** do clipe.
- Gere **um clipe por vez** e confira antes de seguir. Se gerou opções, **mostre ao usuário e espere ele escolher**.

Modelo de prompt:

```
Vertical 9:16 video, [duração] seconds. [Descrição fixa do personagem].
[Ação clara em uma frase]. [Enquadramento], [movimento de câmera].
[Luz e paleta fixas]. Ends holding the same pose.
```

---

## 4. Conferir cada clipe (controle de qualidade)

Antes de usar um clipe, confira:

- Mãos e dedos (IA costuma errar), rosto, objetos que somem ou derretem.
- Texto escrito na cena (costuma sair errado: evite pedir texto dentro do vídeo).
- Quadros travados ou repetidos.
- **Aproveite só o trecho bom.** Em geral os primeiros 4 a 6 segundos são os melhores; corte o resto em vez de gerar de novo.

---

## 5. Transições Cinetic v3: qual usar e quando

Uma transição boa **esconde o corte e leva o olho** para o próximo plano. Não use a mesma em todos os cortes e não exagere: corte seco também é transição.

| Nome | Como é | Quando usar | Duração ideal |
|------|--------|-------------|---------------|
| **coarse** (corte por resolução) | O plano vira blocos grandes de pixel, troca no bloco mais grosso e o novo plano ganha nitidez | Ligar duas visões da mesma coisa (de longe → de perto; antes → depois) | 6–8 quadros para "derreter" + 8–12 para voltar (≈0,5 s a 30 fps) |
| **split** (abrir uma fenda) | A imagem se abre ao meio como uma cortina curva e revela o próximo plano por baixo | Revelar algo novo, mudar de assunto, "abrir" uma cena | ≈10 quadros para abrir (0,35–0,5 s) |
| **bands** (faixas em movimento) | Faixas horizontais deslizam em sentidos alternados, com borrão de movimento | Várias mudanças rápidas, montagem enérgica, troca de lugar | 16–30 quadros (0,5–1 s) |
| **mix** (fusão) | Uma imagem some enquanto a outra aparece | Passagem de tempo, clima calmo, emoção | 0,5–1 s |
| **corte seco** | Troca direta | Ação rápida, susto, batida da música | 0 s |

Regras de ouro:

1. **Corte na ação ou na batida da música.** A transição começa no último instante "limpo" do plano que sai e termina quando o novo plano já está legível.
2. **Alterne os tipos.** Exemplo para 5 cortes: coarse → split → bands → corte seco → mix.
3. **Mesma direção de movimento** antes e depois da transição (se a câmera vai para a esquerda, as faixas também vão).
4. **Nunca faça transição em cima de texto que ainda está sendo lido.**
5. **Som acompanha a imagem:** o áudio dos dois clipes também se cruza durante a transição.

---

## 6. Edição: cortes, legendas, áudio

- **Nunca altere o arquivo original.** Trabalhe sempre numa cópia.
- **Prévia primeiro:** monte uma versão leve (metade da resolução) para o usuário aprovar. Só depois faça a versão final.
- **Legendas:** 2 a 3 palavras por vez, na parte de baixo (acima da área dos botões no vertical), fonte grossa, branca com borda preta e sombra, sem tarja. A palavra que está sendo falada fica destacada em outra cor (amarelo, por exemplo).
- **Silêncios:** corte pausas maiores que 0,4 s na narração.
- **Zoom de ênfase (punch-in):** nos momentos importantes, aproxime 12% de repente, alternando com cortes normais.
- **Música:** por baixo da voz, em volume baixo (≈18%), com fade de 1,5 s no final.
- **Volume final:** normalizar para −14 LUFS (padrão do YouTube e redes).
- **Exportar:** MP4, H.264, 30 fps, 1080x1920 (vertical) ou 1920x1080 (horizontal).

---

## 7. Montagem automática (se você puder rodar código)

Este repositório tem o script `skills/muse-edicao-cinetic/scripts/montar_muse.py`, que faz toda a colagem com as transições acima. Requisitos: Python 3, `opencv-python`, `numpy` e FFmpeg.

```bash
pip install opencv-python numpy
# prévia leve (metade do tamanho)
python skills/muse-edicao-cinetic/scripts/montar_muse.py previa.mp4 c1.mp4 c2.mp4 c3.mp4 --scale 0.5
# versão final vertical, transições alternadas, música por baixo
python skills/muse-edicao-cinetic/scripts/montar_muse.py final.mp4 c1.mp4 c2.mp4 c3.mp4 \
    --transicao auto --dur 0.5 --musica trilha.mp3
# horizontal 16:9 e aproveitando só um trecho do clipe 2 (de 0,3 s a 4,5 s)
python skills/muse-edicao-cinetic/scripts/montar_muse.py final.mp4 c1.mp4 c2.mp4 \
    --w 1920 --h 1080 --corta "1:0.3-4.5"
```

Opções: `--transicao auto|coarse|split|bands|mix|corte`, `--dur` (segundos de cada transição), `--fps`, `--musica`, `--vol-musica`.

As funções das transições estão em `skills/cinetic-studio/scripts/fx.py` (`coarse_cut`, `split`, `bands`, `rack`, `Transfer`). Detalhes técnicos e tempos estão em `skills/cinetic-studio/references/effects.md`.

## 8. Se você NÃO puder rodar código

Entregue ao usuário, em vez do vídeo editado:

1. A tabela de planos (seção 2).
2. Os prompts de cada clipe (seção 3), prontos para gerar um por um.
3. A **lista de montagem**: ordem dos clipes, trecho aproveitado de cada um (início–fim em segundos), a transição de cada corte e a duração dela.
4. As legendas com o tempo de cada uma.

Assim o usuário (ou o Claude) roda o `montar_muse.py` com essa lista e o vídeo sai igual ao planejado.

---

## 9. Checklist final antes de entregar

- [ ] Gancho nos 2 primeiros segundos
- [ ] Nenhum plano com mais de 6 s sem mudança
- [ ] Transições variadas e no ritmo da ação ou da música
- [ ] Mãos, rostos e objetos conferidos
- [ ] Legendas legíveis e dentro da área segura
- [ ] Áudio sem estouro, música baixa sob a voz
- [ ] Formato e resolução certos
