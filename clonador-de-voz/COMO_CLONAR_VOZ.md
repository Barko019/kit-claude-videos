# 🎙️ Como clonar uma voz: guia completo

O clonador roda **100% no seu PC** (Windows). Ele usa o motor **KoboldCpp** com o modelo **Qwen3-TTS 1.7B**. Não tem mensalidade nem limite de caracteres, e o áudio não vai para nenhum servidor.

⚠️ **Antes de tudo:** clone só a **sua** voz, ou a de quem deu permissão por escrito. Imitar outra pessoa sem autorização pode dar processo e derrubar o canal.

---

## 1. Instalação (só na primeira vez)

### 1.1 Programas necessários
| Programa | Como instalar | Para quê |
|---|---|---|
| **Python 3.12+** | [python.org/downloads](https://www.python.org/downloads/). **Marque "Add Python to PATH"** | Roda o clonador |
| **FFmpeg** | No PowerShell: `winget install ffmpeg` (depois feche e abra o terminal) | Lê mp3, m4a e vídeo; salva em mp3 |

Placa de vídeo: qualquer uma que tenha **Vulkan** (NVIDIA, AMD ou Intel recentes) deixa tudo bem mais rápido. Sem placa de vídeo também funciona pelo processador, só que mais devagar.

### 1.2 Baixar o motor de voz
Dê dois cliques em **`Baixar_Modelos.bat`**. Ele baixa para a pasta `modelos/`:
- `koboldcpp-nocuda.exe` (cerca de 90 MB), do [GitHub oficial do KoboldCpp](https://github.com/LostRuins/koboldcpp/releases);
- `qwen3-tts-1.7b-base-q8.gguf` (cerca de 2,7 GB), do [Hugging Face do KoboldCpp](https://huggingface.co/koboldcpp/tts/tree/main/audiocpp).

O Windows pode mostrar o aviso "O Windows protegeu o computador" quando o KoboldCpp abrir. Nesse caso clique em **Mais informações → Executar assim mesmo**. É um programa de código aberto bem conhecido.

### 1.3 Abrir
Dê dois cliques em **`Abrir_Clonador_de_Voz.bat`**.
- Na primeira vez ele cria o ambiente Python e instala `numpy`, `scipy` e `noisereduce`.
- Depois abre o navegador em **http://127.0.0.1:8770**.

---

## 2. Gravar uma boa amostra de voz (é isso que define a qualidade)

| Faça | Evite |
|---|---|
| De 10 a 15 segundos falando sem parar | Menos de 6 segundos, ou um áudio enorme |
| Ambiente silencioso, microfone perto | Música de fundo, eco, ventilador, rua |
| Fale do jeito que quer ouvir depois (animado, calmo...) | Sussurrar ou gritar |
| Frases completas e naturais | Ler lista de palavras soltas |
| Uma pessoa só | Duas vozes no mesmo trecho |

💡 **Dica de ouro:** a voz clonada copia a **emoção** da amostra. Quer narração empolgada? Grave a amostra empolgado. Dá para criar várias versões da mesma voz, como `joao_calmo`, `joao_animado` e `joao_suspense`, e escolher uma para cada cena.

O arquivo pode ser `.mp3`, `.wav`, `.m4a`, `.ogg` ou até um vídeo `.mp4`: o clonador separa o áudio sozinho.

---

## 3. Clonar (na tela do clonador)

1. Clique em **Iniciar Motor**. Espere o status ficar **pronto**. Na primeira vez leva cerca de 1 minuto, porque ele carrega 2,7 GB.
   - Se der erro na placa de vídeo, troque o modo para **CPU** e inicie de novo.
2. Na parte de **cadastrar voz**:
   - **Arquivo de áudio ou vídeo**: escolha a gravação;
   - **Nome da voz (sem espaços)**: por exemplo `joao_animado`;
   - **Transcrição exata do trecho falado**: escreva **palavra por palavra** o que é dito no áudio. Isso melhora MUITO o resultado;
   - **Início / Fim em segundos** (opcional): use para pegar só o melhor pedaço de um áudio longo. Exemplo: de 5 a 17;
   - clique em **Preparar e Salvar Voz**. Ele limpa o ruído, normaliza o volume e salva em `vozes/joao_animado.wav` + `.txt`.
3. Na parte de **gerar**:
   - **Escolha a voz**;
   - **Texto**: escreva o que a voz deve falar. Pode ser longo, porque ele divide em frases sozinho;
   - **Idioma**: portuguese;
   - **Temperatura**: entre 0,3 e 0,5. Quanto mais baixa, mais estável; quanto mais alta, mais expressiva, mas pode errar mais;
   - **Seed**: deixe um número fixo (por exemplo 21) para o resultado sair igual toda vez. Se uma frase saiu ruim, mude só o seed e gere de novo;
   - **Gerar Áudio**. O arquivo vai para `saidas/`, e o botão **Abrir pasta saidas/** abre a pasta.

---

## 4. Problemas comuns

| Problema | Solução |
|---|---|
| "Python não encontrado" | Reinstale o Python marcando **Add Python to PATH** |
| "Nenhum modelo .gguf encontrado" | Rode `Baixar_Modelos.bat` de novo |
| Motor não fica pronto ou fecha | Troque para modo **CPU**; confira se o antivírus não bloqueou o `koboldcpp-nocuda.exe` |
| Saiu em .wav e não em .mp3 | Falta o FFmpeg: `winget install ffmpeg` |
| Voz não parece com a pessoa | Amostra com ruído, curta ou sem transcrição. Grave de novo seguindo a seção 2 |
| Pronunciou uma palavra errado | Escreva do jeito que se fala (ex.: "Rámilton" em vez de "Hamilton") ou mude o seed |
| Sotaque estranho no começo | Comece o texto com uma frase curta e simples |

---

## 5. Usar pelo Claude (automático)

Com o clonador aberto, peça ao Claude: **"Narra esse roteiro com a voz joao_animado"**. O Claude sabe chamar o clonador direto pela API local (veja a seção "Clonador de voz" no [CLAUDE.md](../CLAUDE.md)).

Também dá para preparar uma voz pelo terminal:
```powershell
.venv\Scripts\python.exe preparar_voz.py "minha_gravacao.mp3" joao_animado --texto "o que foi falado no trecho" --inicio 0 --fim 12
```
