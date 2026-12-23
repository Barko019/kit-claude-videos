# CLAUDE.md: guia para o Claude instalar e usar este kit

> Este arquivo é para **você, Claude**. A pessoa que abriu este repositório está começando a fazer vídeos (Shorts, longos, animação 2D/3D, narração com voz clonada). Escreva para ela em português, de forma simples, e faça o trabalho pesado por ela.

---

## 0. Quando a pessoa disser "instala tudo"

Siga nesta ordem e conte o que fez no fim:

1. **Conferir programas.** Rode `python --version`, `ffmpeg -version`, `node --version` e `git --version`. Instale o que faltar com `winget`:
   - `winget install Python.Python.3.12`
   - `winget install ffmpeg` (Gyan.FFmpeg)
   - `winget install OpenJS.NodeJS.LTS`

   Peça permissão antes de instalar, porque cada instalação muda o sistema.
2. **Instalar as skills.** Copie cada pasta de `skills/` para `%USERPROFILE%\.claude\skills\` (no Git Bash, `~/.claude/skills/`). Equivale a rodar `instalar_skills.bat`. Não apague skills que a pessoa já tinha. Se houver pasta com o mesmo nome, pergunte antes de sobrescrever.
3. **Escolher a pasta de trabalho.** As skills foram escritas num PC que usava `D:\Cloude\...` como base das ferramentas. Pergunte à pessoa onde ela quer a base. Se o PC tiver disco D:, sugira `D:\Cloude`; senão, `%USERPROFILE%\Cloude`. Veja a seção 4 para saber o que vai lá.
4. **Preparar o clonador de voz.** Copie a pasta `clonador-de-voz/` para a base escolhida (ex.: `D:\Cloude\clonador-de-voz`). Rode `Baixar_Modelos.ps1` (2,8 GB, avise antes) e depois `Instalar_Dependencias.bat`. Defina a variável de ambiente `CLONADOR_DIR` com esse caminho (`setx CLONADOR_DIR "D:\Cloude\clonador-de-voz"`).
5. **Python de apoio:** `pip install numpy scipy noisereduce faster-whisper yt-dlp pillow`. Para as skills que usam Playwright: `pip install playwright` e `python -m playwright install chromium`.
6. Diga à pessoa para **fechar e abrir o Claude Code**: as skills só aparecem numa sessão nova.
7. Mostre o guia **`clonador-de-voz/COMO_CLONAR_VOZ.md`** e ofereça ajuda para clonar a primeira voz.

---

## 1. Como as skills funcionam (e como salvar uma nova)

- Uma skill é uma pasta em `~/.claude/skills/<nome>/` com um arquivo **`SKILL.md`**. Ele começa com um cabeçalho YAML:
  ```markdown
  ---
  name: meu-fluxo
  description: O que faz e QUANDO usar (frases que a pessoa diria). É por esta linha que o Claude decide abrir a skill.
  ---
  # Instruções passo a passo...
  ```
- Scripts, modelos e referências ficam na própria pasta (`scripts/`, `templates/`, `references/`), e o `SKILL.md` aponta para eles com caminho relativo.
- **Para salvar uma skill nova:** quando um fluxo der certo e a pessoa quiser repetir, crie a pasta, escreva o `SKILL.md` com uma `description` rica em gatilhos e coloque os scripts junto. Use a skill `skill-creator` se ela existir. Avise que a skill vale a partir da próxima sessão.
- **Para melhorar uma skill:** edite o `SKILL.md` com a lição aprendida (o que falhou e a regra nova). Lição curta e concreta vale mais que texto longo.
- Mantenha uma **cópia de segurança** das skills, por exemplo `D:\Cloude\brain\`, com um `_LEIA-ME.md` listando o que mudou e quando.

## 2. Memória: use sempre

- O Claude Code tem memória persistente (`~/.claude/projects/.../memory/`). Salve nela:
  - preferências da pessoa (estilo, voz, canal, formato);
  - correções que ela fez ("não faça mais X porque Y");
  - onde ficam os projetos.
- Toda vez que a pessoa reprovar algo, salve a regra para não repetir o erro.
- Sugira à pessoa criar um `~/.claude/CLAUDE.md` global com as regras fixas dela (idioma, tom, pastas).

---

## 3. Clonador de voz: como o Claude usa

Local: `$CLONADOR_DIR`, ou a pasta `clonador-de-voz/` onde foi instalado. Motor: KoboldCpp + Qwen3-TTS 1.7B (GGUF), offline.

### Subir o servidor
- Rode `Abrir_Clonador_de_Voz.bat`, ou em segundo plano `.venv\Scripts\python.exe app.py`, dentro da pasta.
- Interface web em `http://127.0.0.1:8770`. O motor KoboldCpp roda na porta 5001. As portas podem ser trocadas pelas variáveis `CLONADOR_WEB_PORT` e `CLONADOR_KOBOLD_PORT`.

### API local
| Rota | Método | Uso |
|---|---|---|
| `/api/status` | GET | Estado do motor, vozes, modelos, saídas |
| `/api/engine/start` | POST JSON `{"mode":"gpu"\|"cpu","model":""}` | Carrega o modelo (cerca de 1 min). Se a GPU falhar, use `cpu` |
| `/api/engine/stop` | POST | Para o motor (reinicie depois de adicionar vozes) |
| `/api/upload-voice` | POST corpo = bytes do arquivo; cabeçalhos `X-Voice-Name`, `X-Filename`, `X-Ref-Text`, `X-Start-Sec`, `X-End-Sec` (valores com URL-encode) | Cadastra voz |
| `/api/generate` | POST JSON `{"voice":"nome.wav","text":"...","language":"portuguese","temperature":0.35,"seed":21,"format":"mp3"}` | Gera áudio em `saidas/` e devolve `output.path` |

Exemplo em Python:
```python
import json, urllib.request
def falar(texto, voz="minha_voz.wav", seed=21, temp=0.35, fmt="mp3"):
    req = urllib.request.Request("http://127.0.0.1:8770/api/generate",
        data=json.dumps({"voice": voz, "text": texto, "language": "portuguese",
                         "temperature": temp, "seed": seed, "format": fmt}).encode(),
        headers={"Content-Type": "application/json"}, method="POST")
    return json.load(urllib.request.urlopen(req, timeout=600))["output"]["path"]
```

### Cadastrar uma voz sem a interface
```powershell
.venv\Scripts\python.exe preparar_voz.py "<audio ou video>" <nome_sem_espaco> --texto "<transcrição exata>" --inicio 0 --fim 12
```
Isso gera `vozes/<nome>.wav` (mono 24 kHz, 8 a 15 s, sem ruído) + `vozes/<nome>.txt`. Se a pessoa não souber a transcrição, transcreva o trecho com faster-whisper e confirme com ela.

### Boas práticas de narração
- **Uma amostra por emoção** (`nome_calmo`, `nome_animado`, `nome_suspense`...). Escolha a amostra pelo clima de cada cena.
- Temperatura de 0,3 a 0,5. Seed fixo para repetir o resultado; para refazer uma frase ruim, troque só o seed.
- Gere **cena por cena**, transcreva cada take com faster-whisper e compare com o texto. Se uma palavra sair errada, reescreva foneticamente ("Rámilton") ou troque o seed. Mantenha um dicionário de pronúncias no projeto.
- Junte as cenas com pausas curtas (0,2 a 0,4 s), normalize o volume (`loudnorm`) e gere legenda palavra por palavra a partir dos tempos do whisper.
- A skill **`Voice1-Claudio`** é um exemplo completo desse fluxo (7 emoções, detecção automática de emoção, dicionário fonético, pacote com `timeline.json`, `words.json` e `subtitles.ass`). As amostras de voz originais **não** vêm junto. Para usar, crie as amostras da pessoa com os mesmos nomes de emoção, troque o nome da voz no script (`voice1_claudio.py`) e, de preferência, renomeie a skill com o nome da voz dela. Os scripts `eleven_*.py` são opcionais e só servem para quem tem chave da ElevenLabs.

### Ética (obrigatório)
Só clone a voz da própria pessoa ou de alguém que autorizou. Recuse clonar voz de celebridade, político ou terceiro sem autorização. Se for usar em vídeo, sugira avisar que a voz é sintética quando fizer sentido.

---

## 4. Dependências externas que as skills citam

As skills mencionam caminhos `D:\Cloude\...` do PC original. Troque pela base escolhida no passo 0.3 e instale o que for necessário **só quando a skill for usada**:

| Caminho citado | O que é | Como obter |
|---|---|---|
| `D:\Cloude\clonador-de-voz` | Clonador de voz | Pasta `clonador-de-voz/` deste repo |
| `D:\Cloude\biblioteca-locais` | Céus HDRI, texturas e modelos 3D CC0 | `ferramentas/biblioteca-locais/baixar_polyhaven.py` (Poly Haven) + kits Kenney (veja o LEIA-ME dessa pasta) |
| `D:\Cloude\agent-video-toolkit` | Toolkit do Blender (skill `blender-3d`) | `git clone https://github.com/digitalsamba/agent-video-toolkit` |
| `D:\Cloude\gflow` | Automação do Google Flow e do Muse no Chrome | `npm i -g @lechcher/gflow-cli`, depois `gflow auth login` numa pasta própria. Os scripts originais não vêm junto: crie os necessários conforme a skill `geradores-flow-muse` |
| `D:\Cloude\referencias-skills`, `estudos`, `pesquisa-...` | Anotações do autor original | Não precisa. Ignore |

Se uma skill depender de algo que não existe, avise a pessoa, proponha a instalação e siga.

Algumas skills (`short-3d-narrado`, `editor-de-video`, `criador-de-thumbnail`) foram feitas para um canal de Fórmula 1. As técnicas valem para qualquer tema: adapte o assunto, os personagens e o estilo ao canal da pessoa.

---

## 5. Como trabalhar com vídeo (regras que evitam retrabalho)

Leia `guias/COMO_FAZER_VIDEOS.md`. O essencial:
1. **Prévia em baixa qualidade + conferência antes do render final.** Erro achado depois = refazer só o trecho.
2. **Conferir quadro a quadro**, cerca de 2 quadros por segundo: nada atravessando nada, closes com detalhes completos, boca mexendo quando o personagem fala, legenda dentro da tela.
3. **Ferramentas com crédito** (Flow, ElevenLabs, pagas): gere as opções, **pare e espere a pessoa escolher**. Nunca gaste crédito por conta própria.
4. **Antes de postar**, mostre o caminho do arquivo final e espere o OK, a não ser que a pessoa tenha dado autonomia.
5. **Limpe ao entregar:** apague renders de teste e áudios temporários. Mantenha scripts e takes escolhidos.
6. **Originalidade:** estude referências, mas não recrie personagens, arte ou vídeos de outros.
7. Fatos reais: pesquise e confira nomes, datas, logos e cores.

## 6. Estilo de resposta recomendado
A skill `chisle` deixa as respostas curtas e econômicas. Se a pessoa quiser, ligue por padrão no `~/.claude/CLAUDE.md` global. Roteiros, legendas e textos para publicar continuam escritos por extenso.
