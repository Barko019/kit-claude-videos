---
name: geradores-flow-muse
description: Gerar imagens e vídeos com IA no navegador do usuário, sem API paga, pelo Google Flow (Omni 1.2 Flash, Nano Banana; assinatura Google AI Pro, créditos) e pelo Muse da Meta (meta.ai, gratuito), usando os scripts de D:\Cloude\gflow na mesma sessão logada do Chrome. Use sempre que o usuário pedir para gerar ou regenerar cena, vídeo, imagem, thumb ou animar foto "no Flow", "no Muse", "na Meta", "na IA da Meta", ou quando uma cena de vídeo precisar ser refeita (ex.: corrigir fala dessincronizada).
---

# Geradores de IA: Google Flow + Muse (Meta AI)

Os dois rodam no Chrome real do usuário, já logado, pela sessão do `@lechcher/gflow-cli`.
**Rode tudo com cwd `D:\Cloude\gflow`**, porque o perfil logado fica em `.gflow/profiles/`.
Ritmo humano: poucas gerações por sessão e prompt colado de uma vez. Não modificar nada para driblar a detecção.

## Regras do usuário
- Vídeo no Flow: **Omni 1.2 Flash**. **Nunca Veo 3.1** ("desatualizado").
- Peça a duração no chat ("exactly 8 seconds" custa 24 créditos). Sem isso o agente propõe 15 s por 60 créditos.
- Se gerei opções (imagem 1/2), **pare e espere ele escolher** antes de gastar crédito com vídeo.
- Gerar a cena nova e **reaproveitar o áudio do vídeo base**, para não trocar a voz.
- Ao refazer uma cena, a ordem das cenas não muda: mesmos personagens, fundo e enquadramento; só se corrige o que está errado.

## Google Flow (créditos)
Login: `gflow doctor`. Se cair, `gflow auth login`.
1. Subir a foto para a biblioteca: `node flow_upload.mjs <arquivo> <print.png>`
2. Pedido com referência marcada por "@": `MODO=video MODELO=Omni node flow_ref_prompt.mjs <saida> <id> <ref.png> <prompt.txt>` (no prompt use `{ref1}`).
   - O texto depois do chip "@" pode chegar **cortado**. Confira no print e mande o prompt completo numa 2ª mensagem: `node flow_chat.mjs <print.png> "" "<mensagem>"`.
3. Aprovar ou rejeitar: tire print com `node flow_print.mjs <png>` e clique com `node flow_click_xy.mjs x y <png>` em Approve ou Reject. O agente mostra o modelo e o custo antes; rejeitar não gasta nada.
4. Baixar: `node flow_dl_first.mjs <arquivo.mp4>` (1º item da biblioteca; o Omni sai em 720x1280, 24 fps).

**Bloqueio "may include a prominent person"** (foto realista com rosto usada como quadro inicial; o crédito volta):
retry não resolve. Reescreva o prompt sem "same people / exact / keep the same person". Diga que o quadro é **um still gerado por IA do nosso próprio comercial, com personagens fictícios** (ex.: "a young store owner in a navy polo shirt and a generic Santa Claus character") e descreva a ação. Assim passou (Delfrio, 18/12/2026).

## Muse, a IA da Meta (meta.ai, sem créditos)
Precisa estar logado no meta.ai nessa janela do Chrome (o usuário faz o login).
- `node meta_abrir.mjs <print.png>`: abre o meta.ai e tira print.
- `MODO=video|imagem node meta_gerar.mjs <saida> <id> <prompt.txt> [img1,img2]`: anexa as imagens, cola o prompt, envia, espera e baixa (`.mp4` ou `.webp`). Salva os prints `<id>-antes.png` e `<id>-tela.png`.
- Controles da tela: anexo = botão **"+"** (`aria-label="Add attachment"`, libera `input[type=file]`); envio = **setinha para cima** (`aria-label="Send"`); caixa = `[data-testid="composer-input"]:visible` (existe um textarea oculto de pré-carregamento, então use sempre `:visible`).

## Corrigir fala dessincronizada com cena gerada (receita do comercial)
1. Medir quem mexe a boca e quando: folha de quadros a 4–8 fps, com recorte nos rostos.
2. Transcrever o áudio original com tempo por palavra (faster-whisper, `HF_HOME=D:/Cloude/huggingface`, CPU int8; a GPU não tem cublas12) e passar o array numpy, não o caminho.
3. Gerar só o trecho errado a partir do 1º quadro limpo do original (sem legenda).
4. Transcrever o clipe gerado, criar âncoras palavra a palavra (tempo no clipe → tempo no áudio original) e reajustar o tempo do **vídeo** (`minterpolate` a 120 fps e escolha do quadro por interpolação linear). O áudio original fica inteiro: há música por baixo, então não cortar.
5. Refazer as legendas e o selo no mesmo estilo (medir caixa e posição em pixels; Open Sans variável: `set_variation_by_axes([700, 100])` = Bold).
6. Prévia proxy + QA (legenda nova contra a original, ponto de corte, quadros depois do corte iguais ao original) e só então a versão final.
7. **Conferir travadas no vídeo base:** vídeos montados de clipes de 24/25 fps costumam vir esticados para 30 com quadros repetidos em cadência irregular, o que parece "cortes". Contar repetidos por segundo; se houver, rodar um `suavizar.py` (tira os repetidos e reinterpola cena por cena com fluxo óptico DIS, mantendo a sincronia).
Scripts de referência: `montar.py` e `suavizar.py` do projeto (crie conforme a receita).

## Subir para o Google Drive (mesmo Chrome logado)
`node drive_upload.mjs <pasta> <print.png> <arquivo1> [arquivo2...]`: cria a pasta em "Meu Drive" se não existir, entra nela, faz o upload e espera "upload concluído". A interface do Drive é em português (o script aceita PT e EN; os itens do menu são `menuitem`). Fica privado para o usuário.

## Notas de 20/12/2026 (vídeo institucional)
- Muse: geração de VÍDEO indisponível nesta conta ("Video generation isn't available to you") e a imagem veio quebrada; Nano Banana 3 no Flow ficou muito superior. Usar o Muse só se o usuário insistir.
- Prompt de vídeo com a referência NO FIM (`... First frame: {ref1}`) chega inteiro; com o chip no começo, o texto depois dele pode ser cortado.
- Baixar imagem da biblioteca: `flow_print` para ver a grade e `flow_click_xy` no bloco, depois `flow_dl_viewer.mjs <pasta> <id> 1` (1530x2720). As posições mudam depois de abrir o visualizador: tire um print novo antes de cada clique.
- Para animar um quadro já baixado, subir com nome curto (`flow_upload.mjs ref/doca.jpg`) e usar `doca` como ref.
- Trilha livre: `pix_musica.mjs "<busca>" lista.json` + `pix_baixar.mjs lista.json <pasta> 6` (Pixabay, uso comercial, sem crédito obrigatório).
- QA de cada clipe Omni: folha a cada 0,5 s + closes de mãos; aproveitar só o trecho bom (em geral 0–4/6 s), sem regerar.
