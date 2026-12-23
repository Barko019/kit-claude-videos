---
name: muse-edicao-cinetic
description: Fluxo completo de vídeo com o Muse da Meta (meta.ai): planejar planos, gerar os clipes no Muse, conferir, cortar o trecho bom e colar tudo com transições Cinetic v3 (coarse, split, bands, mix) e áudio cruzado, legenda e loudnorm. Use quando o usuário pedir para gerar e editar vídeo no Muse, colar clipes do Muse/Meta AI com transição, ou montar um vídeo de clipes de IA.
---

# Muse + edição + transições Cinetic v3

Regras de planejamento, prompts, transições e edição: leia `../../GUIA-PARA-O-MUSE.md` (no repo) ou a cópia `GUIA-PARA-O-MUSE.md` nesta pasta. Siga-o.

## Ferramentas
- Gerar no Muse: `muse/meta_gerar.mjs` (precisa do `@lechcher/gflow-cli` e do Chrome logado no meta.ai; rodar com cwd na pasta do perfil do gflow).
  `MODO=video|imagem node meta_gerar.mjs <saida> <id> <prompt.txt> [img1,img2]`
- Print / estado da tela: `node meta_abrir.mjs <print.png>`, `node meta_print.mjs <print.png>`.
- Baixar imagens já geradas da conversa aberta: `node meta_ultimas.mjs <pasta> <id>`.
- Colar com transições: `python scripts/montar_muse.py saida.mp4 c1.mp4 c2.mp4 ... [--scale .5] [--transicao auto] [--dur .5] [--musica x.mp3] [--corta "i:ini-fim"]`.
  Usa `fx.py` da skill `cinetic-studio` (procura em `../cinetic-studio/scripts`, `~/.claude/skills/cinetic-studio/scripts` ou `CINETIC_SCRIPTS`).
- Cortes por silêncio, legenda palavra por palavra e render final: skill `editor-de-video`.

## Ordem
1. Perguntar formato, duração, tema, áudio (uma mensagem).
2. Tabela de planos → mostrar.
3. Gerar um clipe por vez; se houver opções, parar e esperar a escolha.
4. QA de cada clipe (mãos, rosto, texto, travadas); anotar o trecho bom.
5. Prévia `--scale .5` → QA → OK do usuário → final `--scale 1`.
6. Legendas e narração com `editor-de-video` sobre o arquivo montado.
7. Apagar temporários; informar o caminho final.

Ritmo humano no Muse: poucas gerações por sessão, prompt colado de uma vez, sem driblar detecção.
