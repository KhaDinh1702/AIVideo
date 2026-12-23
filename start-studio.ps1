# Khoi chay Viet Pantry Lab Studio tren Windows PowerShell (chi can 2 dich vu: Backend + Frontend)
$root = Split-Path -Parent $MyInvocation.MyCommand.Path

Write-Host "[STUDIO] Dang mo Admin Backend + Video Engine (port 4000)..." -ForegroundColor Cyan
Start-Process powershell -ArgumentList "-NoExit", "-Command", "Set-Location '$root\admin-backend'; npm run dev"

Write-Host "[STUDIO] Dang mo Admin Studio Frontend (port 5174)..." -ForegroundColor Cyan
Start-Process powershell -ArgumentList "-NoExit", "-Command", "Set-Location '$root\admin-frontend'; npm run dev"

Start-Sleep -Seconds 3
Write-Host "[STUDIO] Mo trinh duyet tai http://127.0.0.1:5174" -ForegroundColor Green
Start-Process "http://127.0.0.1:5174"
