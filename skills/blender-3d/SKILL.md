---
name: blender-3d
description: >
  Renderizar cenas 3D de verdade no Blender 5.3 (EEVEE/Cycles, luz e sombras de cinema, personagem 3D
  com rig e expressões, sets prontos) a partir de um arquivo JSON de planos (shot spec), usando o
  agent-video-toolkit instalado em D:\Cloude\agent-video-toolkit. Também serve para criar/limpar/reduzir
  modelos .glb (carros, props) para o motor Three.js. Use quando o usuário pedir Blender, 3D de cinema,
  personagem 3D, um plano-herói/abertura/vinheta 3D de alta qualidade, ou um .glb feito no Blender.
---

# Blender 3D (via agent-video-toolkit)

**Onde está tudo** (regra do usuário: ferramentas e referências ficam em `D:\Cloude`, nunca em `D:\Alem-do-Grid`):
- Blender 5.3: `C:\Program Files\Blender Foundation\Blender 5.3\blender.exe` (variável de usuário `BLENDER` já aponta para ele).
- Toolkit: `D:\Cloude\agent-video-toolkit` (Python dele já instalado com `uv sync`). Rodar **sempre a partir dessa pasta**.
- Manual completo (formato do spec, elenco, planos, beats, sets, armadilhas do Blender 5): `D:\Cloude\agent-video-toolkit\docs\blender.md`
  e `D:\Cloude\agent-video-toolkit\.claude\skills\blender\SKILL.md`. Ler a seção "Spec format" antes de escrever um spec.
- Exemplos prontos: `D:\Cloude\agent-video-toolkit\examples\blender-*` (ex.: `blender-disk-panic\spec.json`).

## Comandos (PowerShell)
```powershell
$env:Path = [Environment]::GetEnvironmentVariable('Path','Machine') + ';' + [Environment]::GetEnvironmentVariable('Path','User')
Set-Location D:\Cloude\agent-video-toolkit
uv run tools/blender_render.py doctor --no-bench                      # confere instalação
uv run tools/blender_render.py check  <pasta>\spec.json --res 960x540 # quadros de checagem + contact_sheet.png (~40 s)
uv run tools/blender_render.py render <pasta>\spec.json --res 960x540 # filme de prévia
uv run tools/blender_render.py render <pasta>\spec.json --clips --alpha --to <destino>   # clipes com transparência
uv run tools/blender_render.py open   <pasta>\spec.json               # abre a cena no Blender
uv run tools/blender_render.py reduce --model in.glb --out out.glb --faces 60000 --texture 1024
```
Passe sempre o **arquivo** `spec.json`, não a pasta (a pasta dá PermissionError). Abra o `contact_sheet.png` e olhe antes de renderizar o filme.

## Desempenho medido nesta máquina (GTX 1660 Ti, 02/12/2026)
- EEVEE: **~4,5 s/quadro em 960x540**, **~14 s/quadro em 1080p** → 1 s de vídeo 1080p a 30 fps ≈ 7 min.
- Um Short inteiro (60 s) em Blender 1080p ≈ 7 h: **não** é o caminho para o Short todo.
- Use para: plano-herói curto (3–8 s), abertura/vinheta do canal, capa/thumbnail 3D, um clipe com `--alpha` que entra
  no vídeo do motor Three.js, ou gerar/limpar `.glb` (carro, troféu, capacete) para o `assets-3d-pbr`.
- O Short do canal continua no motor Three.js da skill `short-3d-narrado` (~22 fps de render).
- Renderize um job de Blender por vez (a GPU é o gargalo). Prévia sempre em `--res 960x540` (ou vertical `540x960`).

## Regras de qualidade
Câmera, luz e movimento seguem `~/.claude/skills/short-3d-narrado/references/craft-movimento-e-qualidade.md`
(lentes em mm, ease por papel, transições com causa, crítica por contact sheet). Sem logos reais de equipes/patrocínios
e sem recriar personagens de outras obras.
