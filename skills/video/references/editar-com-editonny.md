# Editar vídeo (editonny + HyperFrames)

O editonny usa o HyperFrames como motor de render. Esta skill junta as duas pontas: o editonny cuida da edição, as skills `hyperframes-*` criam o que o catálogo dele não tem.

## Divisão de trabalho

| Precisa de | Usar |
|---|---|
| Cortar pausas/erros, transcrever, legenda, áudio, enquadramento, export | **`/editonny`** (sempre o ponto de partida) |
| Cena que já existe no catálogo (`python ~/.local/share/editonny/scripts/editonny.py catalog "<termo>"`) | cena do editonny (`scene --use`) |
| Efeito nomeado (glitch, CRT, grain, confete, gráfico) | `hyperframes-registry` **antes** de criar à mão |
| Cena nova, tipografia cinética, stat, lower-third, transição | `hyperframes-animation` + `motion-graphics` |
| Direção visual (paleta, tipografia, ritmo) | `hyperframes-creative` |
| Zoom, punch-in, câmera, keyframes | `hyperframes-keyframes` |
| 3D (formas, câmera, texto flutuando) | `hyperframes-animation` → `adapters/three.md` (Three.js nativo) |
| Mixagem de áudio já na composição | `hyperframes-audio` |

## Fluxo

1. Ler `_memoria/` do projeto e, para identidade visual, o `design-guide.md` se existir. Visual do usuário > visual padrão do editonny.
2. Invocar a skill `editonny` e seguir o contrato dela: ela propõe as configurações e **espera confirmação**; amostra de 8-15 s antes do export. Não pular.
3. Onde faltar cena, escolher na ordem: catálogo do editonny → registry do HyperFrames → cena nova autoral.
4. Cena nova entra no projeto do editonny como composição HyperFrames, validada com `lint`, `check`, `snapshot` e render, usando **a versão pinada do projeto** (hoje `hyperframes@0.8.171`), nunca `latest`.
5. Revisar os quadros (contact sheet) e dizer com honestidade o que está amador antes de elogiar.

## Regras

- Neste PC: `python`, não `python3` (é atalho da Loja). `HYPERFRAMES_SKIP_SKILLS=1` ao rodar `hyperframes init`.
- Estado do ambiente: editonny em `~/.local/share/editonny`; clone em `D:\WORK\GITHUB\editonny`; atualizar só com aceite do usuário (`git pull` + `python install.py --target claude`).
- Animações HTML: tudo seek-safe (render pelo tempo do HyperFrames, nunca relógio). 3D: `data-duration` no root, `renderer.setPixelRatio(1)`, render no evento `hf-seek`.
- Em overlay para OBS (não vídeo exportado): só animar `transform` e `opacity`.
- Não usar imagem para o que dá em CSS/SVG/3D. Original, nunca cópia de produto de terceiros (own3d, NerdOrDie = só referência de qualidade).
- Render pesa CPU/GPU: não rodar durante a live.
- Saída em `~/Downloads/editonny/<data-título>/`. Footage original nunca é alterada.
- Mídia ou texto indo para serviço externo (Gemini, geração de imagem) só com autorização; `snapshot --describe` usa Gemini se houver chave.
- Modelos 3D complexos (GLB/GLTF) vêm de fora (Blender, bibliotecas livres): checar licença antes.

## Ao terminar

Dizer em poucas linhas: o que foi feito, onde está o arquivo, o que ficou fraco. Se algo reutilizável surgiu (cena nova boa, receita 3D), oferecer guardar no Brain (`/guardar`) ou como cena do projeto.
