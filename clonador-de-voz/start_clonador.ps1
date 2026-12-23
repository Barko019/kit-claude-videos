$ErrorActionPreference = "SilentlyContinue"
$AppDir = Split-Path -Parent $MyInvocation.MyCommand.Path
$Url = "http://127.0.0.1:8770"

function Test-Ready {
    try {
        $r = Invoke-WebRequest -Uri "$Url/api/status" -UseBasicParsing -TimeoutSec 2
        return ($r.StatusCode -eq 200)
    } catch {
        return $false
    }
}

if (-not (Test-Ready)) {
    $PyW = Join-Path $AppDir ".venv\Scripts\pythonw.exe"
    if (-not (Test-Path $PyW)) { $PyW = Join-Path $AppDir ".venv\Scripts\python.exe" }
    if (-not (Test-Path $PyW)) { $PyW = "pythonw" }
    Start-Process -FilePath $PyW -ArgumentList "`"$AppDir\app.py`"" -WorkingDirectory $AppDir -WindowStyle Hidden
    for ($i = 0; $i -lt 25; $i++) {
        Start-Sleep -Milliseconds 300
        if (Test-Ready) { break }
    }
}

Start-Process $Url
