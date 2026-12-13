$ErrorActionPreference = "Stop"
Set-Location $PSScriptRoot

Write-Host ""
Write-Host "========================================" -ForegroundColor Cyan
Write-Host "   DEAD SIGNAL - One-Click Launcher" -ForegroundColor Cyan
Write-Host "========================================" -ForegroundColor Cyan
Write-Host ""

# 1. Frontend setup (only if needed)
if (-not (Test-Path "node_modules")) {
  Write-Host "[1/4] Installing frontend packages..." -ForegroundColor Yellow
  npm install
}
if (-not (Test-Path "dist\DeadSignal.html")) {
  Write-Host "[2/4] Building DeadSignal.html..." -ForegroundColor Yellow
  npm run build
} else {
  Write-Host "[1-2/4] Game build ready." -ForegroundColor Green
}

# 2. Backend venv setup (only if needed)
$py = "backend\venv\Scripts\python.exe"
if (-not (Test-Path $py)) {
  Write-Host "[3/4] Setting up Python OpenVINO environment (first run only)..." -ForegroundColor Yellow
  $sysPy = Get-Command python -ErrorAction SilentlyContinue
  if (-not $sysPy) {
    Write-Host "ERROR: Python 3.10-3.13 is required. Install Python and try again." -ForegroundColor Red
    Read-Host "Press Enter to exit"
    exit 1
  }
  & python -m venv "backend\venv"
  & $py -m pip install -r "backend\requirements.txt"
} else {
  Write-Host "[3/4] Python OpenVINO environment ready." -ForegroundColor Green
}

if (-not (Test-Path "backend\models\nova-model\openvino_model.bin")) {
  Write-Host "WARNING: backend\models\nova-model\openvino_model.bin not found." -ForegroundColor Yellow
  Write-Host "         NOVA will use fallback dialogue until the model is placed there." -ForegroundColor Yellow
}

# 3. Start OpenVINO AI server if port 8000 is free
$aiProc = $null
$aiUp = $false
try {
  $h = Invoke-RestMethod -Uri "http://127.0.0.1:8000/health" -TimeoutSec 2
  $aiUp = $true
  Write-Host "[4/4] OpenVINO AI already running on device: $($h.device)" -ForegroundColor Green
} catch {
  if (Test-Path "backend\models\nova-model\openvino_model.bin") {
    Write-Host "[4/4] Starting local Intel OpenVINO AI server..." -ForegroundColor Yellow
    $aiProc = Start-Process -FilePath $py `
      -ArgumentList "-m", "uvicorn", "server:app", "--app-dir", "backend", "--host", "127.0.0.1", "--port", "8000" `
      -WindowStyle Minimized -PassThru

    for ($i = 0; $i -lt 30; $i++) {
      Start-Sleep -Seconds 1
      try {
        $h = Invoke-RestMethod -Uri "http://127.0.0.1:8000/health" -TimeoutSec 2
        $aiUp = $true
        Write-Host "      OpenVINO AI ready on device: $($h.device) (available: $($h.available_devices -join ', '))" -ForegroundColor Green
        break
      } catch {}
    }
  }
}

# 4. Start local game server on port 8123 & open browser
$webProc = $null
$portBusy = $false
try {
  $null = Invoke-WebRequest -Uri "http://localhost:8123/DeadSignal.html" -UseBasicParsing -TimeoutSec 1
  $portBusy = $true
} catch {}

if (-not $portBusy) {
  $webProc = Start-Process -FilePath $py `
    -ArgumentList "-m", "http.server", "8123", "-d", "dist" `
    -WindowStyle Minimized -PassThru
  Start-Sleep -Milliseconds 600
}

$url = "http://localhost:8123/DeadSignal.html"
Write-Host ""
Write-Host "Opening $url in your browser..." -ForegroundColor Cyan
Start-Process $url

Write-Host ""
Write-Host "Game is running! Keep this window open while playing." -ForegroundColor Green
Read-Host "Press Enter here when you are done to stop the servers"

if ($aiProc -and -not $aiProc.HasExited) { Stop-Process -Id $aiProc.Id -Force -ErrorAction SilentlyContinue }
if ($webProc -and -not $webProc.HasExited) { Stop-Process -Id $webProc.Id -Force -ErrorAction SilentlyContinue }
