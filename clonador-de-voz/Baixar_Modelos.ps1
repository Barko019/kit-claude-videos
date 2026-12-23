# Baixa os dois arquivos grandes que o clonador precisa (cerca de 2,8 GB no total).
# Eles nao cabem no GitHub, por isso sao baixados aqui, direto das fontes oficiais.
$ErrorActionPreference = "Stop"
$ProgressPreference = "SilentlyContinue"
$Dir = Join-Path (Split-Path -Parent $MyInvocation.MyCommand.Path) "modelos"
New-Item -ItemType Directory -Force $Dir | Out-Null

$Arquivos = @(
    @{ Nome = "koboldcpp-nocuda.exe"; Url = "https://github.com/LostRuins/koboldcpp/releases/latest/download/koboldcpp-nocuda.exe"; Tam = "~90 MB" },
    @{ Nome = "qwen3-tts-1.7b-base-q8.gguf"; Url = "https://huggingface.co/koboldcpp/tts/resolve/main/audiocpp/qwen3-tts-12hz-1.7b-base-q8_0_v2.gguf"; Tam = "~2,7 GB" }
)

foreach ($a in $Arquivos) {
    $Destino = Join-Path $Dir $a.Nome
    if ((Test-Path $Destino) -and ((Get-Item $Destino).Length -gt 1MB)) {
        Write-Host "[ok] $($a.Nome) ja existe, pulando."
        continue
    }
    Write-Host "Baixando $($a.Nome) ($($a.Tam))... isso pode demorar, nao feche a janela."
    & curl.exe -L --fail --retry 3 -o "$Destino.part" $a.Url
    if ($LASTEXITCODE -ne 0) { throw "Falha ao baixar $($a.Nome). Verifique a internet e rode de novo." }
    Move-Item -Force "$Destino.part" $Destino
    Write-Host "[ok] $($a.Nome) baixado."
}
Write-Host ""
Write-Host "Pronto! Agora abra Abrir_Clonador_de_Voz.bat"
