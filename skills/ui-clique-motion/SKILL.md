---
name: ui-clique-motion
description: Estilo "UI clique" (branco + verde-limão, tudo entra desfocado e assenta nítido, aperto com mola, sons curtos sintetizados em cada clique/pop/digitação/tick/ding) para SITES e VÍDEOS de motion de interface. Kit pronto em kit/ (motion-kit.css, motion-kit.js, sound-kit.js) + demo clicável com modo vídeo 9:16. Use quando o usuário pedir site, landing page, botão, app ou vídeo "naquele estilo do clique com sonzinho", "estilo Clacky", "animação de UI com som", "micro-interações", "deslize/transição de interface" ou motion de produto/app.
---

# UI clique motion

Aprendido em 21/12/2026 com um vídeo do X (11,8 s, 1080x1920, 60 fps; mascote claquete verde "Clacky"). Referência baixada em `D:\Cloude\estudo-ui-clique\ref\ref.mp4`.
Nunca copiar a marca/mascote do vídeo: usar mascote e marca do cliente (a demo usa "Bip" e "Seu Logo").

## Arquivos
- `kit/motion-kit.css`: cores, curvas, cartão escuro, pílulas, botão, pílula de status, mascote CSS.
- `kit/motion-kit.js`: `MK.*` (Web Animations API, sem dependência).
- `kit/sound-kit.js`: `SFX.*` (WebAudio, sem arquivos de som).
- `demo/index.html`: site clicável (o usuário clica em tudo) + `?video` = roda sozinho com cursor falso, para gravar.

Para usar num site: copiar `kit/`, incluir os 3 arquivos, `<body class="mk">`, chamar `MK.bind()`.
`data-press` = aperto com som; `data-reveal` = entra ao rolar; `data-reveal="stagger"` = filhos em cascata; `data-hover-sound` = nota suave no hover (SFX.hover, escala pentatônica). NUNCA tick seco no hover: o usuário reprovou em 21/12.

## A gramática do estilo (o que faz parecer "aquele vídeo")
1. **Toda entrada**: opacidade 0→1, `blur(14px)`→0, escala .92→1, sobe 24px. 550–700 ms, `cubic-bezier(.16,1,.3,1)`.
2. **Toda saída**: acelera (`cubic-bezier(.7,0,.84,0)`), 300–400 ms, borra e encolhe. Nunca corte seco.
3. **Texto**: palavra por palavra, cada uma nasce borrada (gap 110–150 ms). Digitação = cursor verde piscando.
4. **Listas**: cascata de 90–110 ms, cada item com um "pop" num tom mais alto (escada musical).
5. **Clique**: afunda para .93 e volta com mola (overshoot), clarão verde radial saindo do ponto clicado, som grave curto.
6. **Morph**: um elemento vira outro (cartão → ícone "Animando •••", botão → pílula). Whoosh durante.
7. **Acerto/fim**: raios saindo do objeto, confete de mini-mascotes, "ding" agudo, pílula vira ✓ "Pronto".
8. **Fundo**: branco `#fdfdfd`; entre cenas um brilho verde radial que pisca (flash). Objetos rápidos ganham desfoque de movimento.
9. **Mascote**: cai do alto com rotação, achata ao tocar o chão (squash 1.15/.85), anel de brilho expande, pisca os olhos; anda num trilho que se pinta de azul para verde.
10. **Logo final**: ícone entra girando com mola, letras do nome em cascata.

## Cores (medidas no vídeo)
verde `#57ca02` · verde claro `#7ee02a` · selecionado `#d6f6c0` · pílula `#f4f6f4` · fundo `#fdfdfd` · cartão escuro `#0b0d09` com brilho verde embaixo · azul do trilho/contador `#22a7f0`.

## Mapa de som do vídeo (onde cada som cai)
| tempo | evento | som do kit |
|---|---|---|
| 0,26 / 1,09 s | mascote entra / impacto | `thump` + `sparkle` |
| 1,6–2,4 s | digitação, tom subindo | `type(i)` |
| 3,0–3,2 s | cartão vira ícone | `whoosh` + `pop` |
| 4,6–5,4 s | itens da lista em escada | `pop(i)` |
| 6,3 s | clique na opção | `press` |
| 7,8–8,8 s | contador 3,2,1,0 | `tick` |
| 9,1 s | Pronto | `ding` |
Há também uma batida grave de fundo (~100 Hz) marcando as trocas de cena: para vídeo, pôr música com batida e alinhar as trocas nela.

## Vídeo
- Abrir `demo/index.html?video` numa janela 9:16, clicar uma vez (libera o som) e gravar com OBS (áudio do navegador). Cortar o início.
- Render quadro a quadro sem gravar tela: skill `hyperframes` (HTML → vídeo); os sons, nesse caso, são colocados na mixagem (exportar os mesmos sons como WAV ou usar `media-use`).
- Para um vídeo novo: duplicar a demo, trocar as cenas da função `run()` e manter a gramática acima.

## QA
Rodar o modo vídeo no Playwright tirando fotos em vários tempos (ver o roteiro usado em 21/12: viewport 540x960, clique, screenshots) e olhar a folha de contato. Erros já vistos:
- `font: 600 20px/1 inherit` é CSS inválido (a regra inteira é ignorada); usar `var(--mk-font)`.
- Elemento com `display:flex` ignora `hidden`; adicionar `[hidden]{display:none}`.
- `transform` não funciona em `<span>` inline: usar `inline-block` e colocar o espaço como texto fora do span.
- Nome do logo quebrando linha: `white-space: nowrap`.
- Animação com `fill: both` que fica presa trava `:hover` e arrasto (transform). MK.in já solta ao terminar; fazer o mesmo em animações próprias de entrada.
