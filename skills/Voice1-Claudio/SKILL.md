---
name: voice1-claudio
description: >-
  Gera narrações locais em português com a voz clonada oficial Voice1-Claudio (canal Além do Grid,
  calibrada em estúdio via ElevenLabs em 7 entonações: padrao, surpresa, suspense, duvida, intenso,
  calmo e epico + detecção automática de emoção e dicionário fonético global de automobilismo/F1)
  usando o clonador offline em D:\Cloude\clonador-de-voz (KoboldCpp + Qwen3-TTS em GPU). Produz
  áudios avulsos (.mp3/.wav) ou pacote completo de vídeo (áudio por cena, narration_full.wav,
  timeline.json, words.json e subtitles.ass). Use sempre que o usuário pedir a voz Voice1-Claudio,
  voz do Claudio, voz do Além do Grid ou narração local para Shorts e vídeos.
---

# Voice1-Claudio — Narração Local Multi-Entonação

Skill oficial da voz **`Voice1-Claudio`**, rodando **100% offline na GPU** via **KoboldCpp + Qwen3-TTS** (`D:\Cloude\clonador-de-voz`), condicionada por **7 referências limpas de estúdio** geradas via ElevenLabs (`Fabio Souza`), sem música de fundo e sem artefatos de redução de ruído.

## Biblioteca de Entonações (`mood`)

Todas as referências ficam salvas em `assets/` e são sincronizadas automaticamente para `D:\Cloude\clonador-de-voz\vozes\`:

| Mood | Referência | Temp | Quando Usar |
| :--- | :--- | :---: | :--- |
| **`padrao`** | `Voice1-Claudio_padrao.wav` | `0.42` | Narração principal dinâmica, ritmo de documentário/Shorts |
| **`surpresa`** | `Voice1-Claudio_surpresa.wav` | `0.52` | Choque, espanto, virada absurda, revelação inesperada |
| **`suspense`** | `Voice1-Claudio_suspense.wav` | `0.40` | Bastidores, mistério, segredo, tensão crescente |
| **`duvida`** | `Voice1-Claudio_duvida.wav` | `0.46` | Perguntas retóricas, polêmicas, questionamentos (`?`) |
| **`intenso`** | `Voice1-Claudio_intenso.wav` | `0.50` | Clímax de corrida, urgência, ação rápida, impacto |
| **`calmo`** | `Voice1-Claudio_calmo.wav` | `0.38` | Explicação técnica, regras, contexto histórico didático |
| **`epico`** | `Voice1-Claudio_epico.wav` | `0.44` | Fechamento grandioso, legado, homenagem, frase final |
| **`auto`** *(padrão)* | *(seleção automática)* | *(auto)* | Analisa pontuação e palavras-chave de cada cena e escolhe o melhor mood |

> Para regenerar ou ajustar qualquer perfil direto no ElevenLabs no futuro, use [`scripts/gerar_perfis_voice1_claudio.py`](./scripts/gerar_perfis_voice1_claudio.py).

## Pronúncia Global Acertiva (Automática)

O script [`scripts/voice1_claudio.py`](./scripts/voice1_claudio.py) aplica automaticamente — **apenas no texto falado enviado ao Qwen3-TTS**, sem alterar a grafia oficial nas legendas (`words.json`, `timeline.json`, `subtitles.ass`):
- **Dicionário fonético global (`PRONUNCIAS_GLOBAL`)** com 80+ pilotos, circuitos, equipes e termos técnicos de F1 (*Nürburgring*, *Fangio*, *Hamilton*, *Schumacher*, *Häkkinen*, *Räikkönen*, *Verstappen*, *Leclerc*, *McLaren*, *Ferrari*, *Maserati*, *pit-stop*, *Safety Car*, *Spa-Francorchamps*, *Silverstone*, *Crashgate*, *downforce*, *undercut*, etc.).
- **Verbalização automática de anos, porcentagens e multiplicadores** (`1957`, `46,15%`, `5×`) em português natural.
- **Override pontual opcional:** basta incluir `"tts_text"` em qualquer cena do `scenes.json` para forçar uma leitura fonética específica sem mudar a legenda.

## Pronúncia aprovada pelo usuário (03/12/2026)

| Termo | Como falar | Observação |
| :--- | :--- | :--- |
| Brawn / Ross Brawn | **Bráun** | NÃO "Brón" (o usuário reprovou) |
| Barrichello | **Barriquélo** | |
| Mercedes | **Mercêdes** (ê fechado, força no CÊ) | escolhido pelo usuário entre 5 versões (03/12/2026); NÃO "Mercédes" |
| Honda | **Rônda** | |
| FIA / KERS | **Fía** / **Kérs** | não soletrar |
| Button | inglês (≈ "Bâtan") | NUNCA "Batom" |
| Nürburgring | **NÜR**-burg-ring | tônica na 1ª sílaba |
| Gilles Villeneuve | escrever **"Gilles Villeneuve"** (SEM dica) | referência do usuário: youtube.com/shorts/c1ShQXvzGJo (4,6 s). NÃO usar "Jíl Vilnêv": o L final vira "u" e sai "Jiu Vilnêv" |
| Arnoux / René / Jabouille / Renault | Arnú / Renê / Jabuí / Renô | conferidos com o Whisper em 03/12/2026 |

**Quando o usuário mandar um vídeo com a pronúncia certa:** baixe o áudio (`yt-dlp -x`), ache o nome com o Whisper (timestamps por palavra), passe a frase para a voz do Claudio no ElevenLabs (`/v1/speech-to-speech/17ala2THZ6YghHimBcQ5`, modelo `eleven_multilingual_sts_v2`) e compare cada grafia candidata com MFCC+DTW no trecho do nome. Modelo pronto: `D:\Alem-do-Grid\Projetos\villeneuve-dijon-1979\pronuncia\` (`sts.py`, `comparar.py`, `escolher_seed.py`).
| "a Brawn GP" | escrever **"a equipe Brawn GP"** | "a Bráun" emenda em "Abrão" |
| CTA de comentário | "**Me conta** aí nos comentários" | "Escreve aí" soa como "inscreve" |

## Fluxo oficial (correção do usuário em 05/12/2026)

**A voz local narra. O ElevenLabs só gera o que ela erra, para ENSINAR a pronúncia a ela.** O objetivo é aprimorar a voz clonada a cada vídeo e gastar poucos créditos:
1. Narre com `voice1_claudio.py --scenes scenes.json --out audio`.
2. Pente fino com `ouvir.py` (Whisper sem vocabulário). Para nome estrangeiro, transcreva também no idioma do nome: se o Whisper em francês escreve "Romain Grosjean", a pronúncia está certa.
3. Para cada nome errado, teste grafias na voz local (`--text ... --raw-text`, várias seeds) e grave a vencedora em `tts_text` + `seed` da cena e no `PRONUNCIAS_GLOBAL`.
4. **Gabarito com voz grátis (`scripts/gabarito_pronuncia.py`)**: uma voz pronta do ElevenLabs (padrão Thiago, brasileira, `ELBrtmIkk40wCZ5YnlwM`; funciona na chave grátis `ELEVENLABS_API_KEY_2`) fala a frase com o nome. A ferramenta gera a mesma frase na voz local com várias grafias x seeds, compara o trecho do nome com o gabarito (MFCC + DTW) e grava a melhor em `melhor.json`. O nome tem que ser a última palavra da frase. O timbre do Claudio não muda: o gabarito é só régua. Custa ~25 caracteres por nome (a chave grátis tem 10 mil por mês). Ex.: `python gabarito_pronuncia.py --frase "E acerta a roda do {N}." --nome Kvyat --grafias "Kvyat,Kviát,Kvi-át" --seeds 21,7,42 --mood intenso --lang-check en --out kvyat`
   - **Sem ElevenLabs (402 na chave grátis desde 14/12/2026):** baixe 2 ou 3 narrações brasileiras reais do YouTube com o nome (`yt-dlp -x --download-sections "*0-240" "ytsearch3:<nome> narração Band"`), recorte cada ocorrência do nome pelo Whisper com `word_timestamps` e passe `--ref-wavs "pasta/ref_*.wav"`. A distância vira a média contra todos os recortes.
5. Se nenhuma grafia funcionar, gere no ElevenLabs só a frase com o nome e use como referência (seção "Ensinar pronúncia à voz local"). Só em último caso reescreva a frase sem o nome (o nome vai na tela).
6. As chaves ElevenLabs ficam no `.env` (`ELEVENLABS_API_KEY`, `_2`, ...); os scripts trocam de chave sozinhos quando a cota acaba. A voz exige plano Creator ou acima na conta da chave.

Aprendido no Short do Grosjean (05/12/2026): "Romã Grojã" + seed 5 = Romain Grosjean perfeito; "Barêin" para Bahrein; "Rás" para Haas soa certo ("Hass"), mas o Whisper em português escreve "raça"; Kvyat: pelo gabarito do Thiago, a melhor na voz local foi "Kvi-át" seed 21 (já no dicionário).

## Narração inteira no ElevenLabs (só se o usuário pedir)

Para os vídeos longos, a narração final é gerada **no ElevenLabs** (voz Fabio Souza `17ala2THZ6YghHimBcQ5`, a base da Voice1-Claudio), com as mesmas configurações de cada mood. A voz local fica para rascunhos e testes. Copie os scripts para a pasta do projeto (eles trabalham na pasta onde estão):
- `scripts/eleven_narracao.py`: lê o `scenes.json` e gera cada cena em `with-timestamps`, usando `previous_text`/`next_text` para manter a fluidez entre as frases. As dicas fonéticas (`EL_HINTS`, uma palavra por uma palavra) vão só para o áudio; a legenda usa o texto original. Também gera `audio/narration_full.wav`, `timeline.json` (com a marcação real de cada palavra), `words.json` e `subtitles.ass`. Os arquivos ficam salvos e o script pode ser retomado se cair.
- `scripts/eleven_takes.py id1,id2`: gera 4 seeds das cenas problemáticas, escolhe o melhor pela transcrição sem dica de vocabulário e grava `el_seed` no `scenes.json`.
- `scripts/ouvir.py arquivo.mp3`: transcreve SEM dica de vocabulário. Se o Whisper escreve "Button" sozinho, a pronúncia está certa.
- **Plano atual da API:** NÃO usar `output_format=mp3_44100_192` (dá 403). A chave não tem `user_read`, então não dá para consultar a cota.

## Ensinar pronúncia à voz local (referências ElevenLabs)

O dicionário fonético não basta para nomes em inglês. A técnica que funciona:
1. `scripts/eleven_refs.py` + `eleven_refs.json` geram no ElevenLabs uma frase de 15–20 s por mood, com os nomes. O `el_text` leva a dica fonética e o `text` (que vira o .txt da referência) leva a grafia ORIGINAL.
2. As referências ficam em `assets/pronuncia/Claudio-ref_<mood>.wav/.txt` e no clonador (`vozes/`). Depois de adicionar uma referência nova, reinicie o motor (`POST /api/engine/stop` + `/api/engine/start`).
3. Para gerar, use `--voice Claudio-ref_<mood>.wav --raw-text` com os nomes na grafia original. A voz copia a pronúncia da referência e mantém o timbre do Claudio.

## Como Usar

### 1. Gerar narração completa para um vídeo (`scenes.json`)
```json
{
  "scenes": [
    { "id": "01_gancho", "mood": "duvida", "text": "Mas será que foi mesmo só um erro de pilotagem?" },
    { "id": "02_bastidores", "mood": "suspense", "text": "Nos bastidores, um segredo estava prestes a explodir..." },
    { "id": "03_virada", "mood": "surpresa", "text": "Ninguém acreditou no que aconteceu na penúltima volta!" },
    { "id": "04_fechamento", "mood": "epico", "text": "Uma marca eterna na história da Fórmula 1." }
  ]
}
```

Execute:
```powershell
python C:\Users\SEU_USUARIO\.claude\skills\Voice1-Claudio\scripts\voice1_claudio.py --scenes scenes.json --out audio/
```
*(Se omitir `"mood"` em alguma cena, o modo `--mood auto` escolhe automaticamente a entonação ideal.)*

Saídas compatíveis com `short-3d-narrado` e `editor-de-video`:
- `audio/<scene_id>.mp3`
- `audio/narration_full.wav` (`48 kHz` estéreo, highpass `75 Hz` + compressor leve)
- `audio/timeline.json`, `audio/words.json`, `audio/subtitles.ass`

### 2. Gerar um áudio avulso rápido
```powershell
python C:\Users\SEU_USUARIO\.claude\skills\Voice1-Claudio\scripts\voice1_claudio.py --text "Você já parou pra pensar nisso?" --mood duvida --out teste.mp3
```

## Validação (QA Obrigatório)

1. Ouça `audio/narration_full.wav` com `read_file` antes de renderizar o vídeo.
2. Se alguma palavra estrangeira nova precisar de ajuste, adicione-a a `PRONUNCIAS_GLOBAL` em `scripts/voice1_claudio.py` (para beneficiar todos os vídeos futuros) ou use `"tts_text"` na cena.

## Copiar entonação de uma narração de referência (14/12/2026)
Quando o usuário mandar uma narração de referência gerada no ElevenLabs com OUTRA voz (por exemplo, o v3/v4 com tags `[excited]` e `[dramatic pause]`, que acertam pronúncia e emoção), não passe esse áudio ao clonador como referência de voz: ele copiaria o timbre da outra voz. Use `scripts/copiar_entonacao.py`:
```
python copiar_entonacao.py --scenes scenes.json --ref audio_eleven.mp3 --out _entonacao --nomes "Pérez,Sakhir,Russell"
```
- O script alinha a referência às cenas com o Whisper e gera takes locais: mood da cena mais os `alt_moods` da cena no `scenes.json` (2 extras), vezes as seeds.
- Cada take é comparado com o trecho da referência em quatro medidas:
  - melodia: curva de tom em semitons mais intensidade, comparadas por DTW;
  - duração;
  - nomes: MFCC com DTW, palavra a palavra;
  - conteúdo: Whisper sem dica de vocabulário.
- Os vencedores ficam em `_entonacao/escolhidos/`, e o relatório em `ranking.json`. O timbre continua o do Claudio.
- Para o usuário gerar a referência: voz grátis qualquer no site do ElevenLabs, tags entre colchetes e Stability em "Creative" ou "Natural". A voz `17ala2THZ6YghHimBcQ5` (Fabio) exige plano pago.

## Nome que nada acerta: referência mista no clonador (aprovado em 14/12/2026, Russell)
Quando nenhuma grafia acerta um nome e existe um áudio com o nome dito certo (ElevenLabs com qualquer voz, ou um recorte real):
1. Monte `vozes/Claudio-<nome>.wav`, em 24 kHz mono, nesta ordem: as frases da referência que têm o nome, 0,35 s de silêncio e depois `Claudio-ref_<mood>.wav`. O Claudio fica POR ÚLTIMO para a continuação seguir o timbre dele.
2. No `.txt`, coloque o texto das frases da referência seguido do texto do `Claudio-ref_<mood>.txt`.
3. Reinicie o motor: `POST http://127.0.0.1:8770/api/engine/stop` e depois `/api/engine/start` com `{"mode":"gpu"}`.
4. Gere com `--voice Claudio-<nome>.wav --raw-text`, com o nome na grafia ORIGINAL.
5. Mande ao usuário UM ARQUIVO POR OPÇÃO, mais a referência, sem juntar tudo com bipes num arquivo só (ele achou confuso), e pergunte também se o timbre continua o do Claudio.

Russell: `Claudio-russell.wav`, opção aprovada seed 42. "Russel" escrito com um l só e a grafia "Rrássel" foram reprovadas.
