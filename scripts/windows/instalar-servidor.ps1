# Instalador de pedemonte-server para Windows (PC Principal)
# Ejecutar como Administrador desde la carpeta extraida del zip de release.

$ErrorActionPreference = "Stop"

function Test-EsAdministrador {
    $identity = [Security.Principal.WindowsIdentity]::GetCurrent()
    $principal = New-Object Security.Principal.WindowsPrincipal($identity)
    return $principal.IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)
}

if (-not (Test-EsAdministrador)) {
    throw "Ejecuta este script en PowerShell como Administrador."
}

$scriptDir = Split-Path -Parent $MyInvocation.MyCommand.Path
$exeSource = Join-Path $scriptDir "pedemonte-server.exe"
if (-not (Test-Path $exeSource)) {
    $exeSource = Join-Path (Split-Path -Parent $scriptDir) "pedemonte-server.exe"
}
if (-not (Test-Path $exeSource)) {
    throw "No se encontro pedemonte-server.exe junto al script."
}

$installDir = Join-Path $env:ProgramFiles "PedemonteMateriales\Server"
$dataDir = Join-Path $env:ProgramData "PedemonteMateriales"
$backupsDir = Join-Path $dataDir "backups"
$updatesDir = Join-Path $dataDir "updates"
$taskName = "PedemonteMaterialesServer"
$httpPort = 3030
$discoveryPort = 3031

New-Item -ItemType Directory -Force -Path $installDir | Out-Null
New-Item -ItemType Directory -Force -Path $dataDir | Out-Null
New-Item -ItemType Directory -Force -Path $backupsDir | Out-Null
New-Item -ItemType Directory -Force -Path $updatesDir | Out-Null

# Detener instancia previa si existe para permitir actualizar in-place.
if (Get-ScheduledTask -TaskName $taskName -ErrorAction SilentlyContinue) {
    Stop-ScheduledTask -TaskName $taskName -ErrorAction SilentlyContinue
}
Get-Process -Name "pedemonte-server" -ErrorAction SilentlyContinue | Stop-Process -Force -ErrorAction SilentlyContinue
Start-Sleep -Milliseconds 500

Copy-Item -Path $exeSource -Destination (Join-Path $installDir "pedemonte-server.exe") -Force

$launcherPath = Join-Path $installDir "iniciar-servidor.ps1"
@"
`$env:PEDEMONTE_DATA_DIR = "$dataDir"
`$env:PEDEMONTE_BIND_ADDR = "0.0.0.0:$httpPort"
`$env:PEDEMONTE_DISCOVERY_PORT = "$discoveryPort"
Set-Location "$dataDir"
& "$installDir\pedemonte-server.exe"
"@ | Set-Content -Path $launcherPath -Encoding UTF8

$action = New-ScheduledTaskAction -Execute "powershell.exe" -Argument "-NoProfile -WindowStyle Hidden -ExecutionPolicy Bypass -File `"$launcherPath`""
$trigger = New-ScheduledTaskTrigger -AtStartup
$principal = New-ScheduledTaskPrincipal -UserId "SYSTEM" -LogonType ServiceAccount -RunLevel Highest
$settings = New-ScheduledTaskSettingsSet -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries -RestartCount 5 -RestartInterval (New-TimeSpan -Minutes 1) -ExecutionTimeLimit (New-TimeSpan -Days 0)

Register-ScheduledTask -TaskName $taskName -Action $action -Trigger $trigger -Principal $principal -Settings $settings -Force | Out-Null

# Reglas de Firewall solo para red Privada.
Remove-NetFirewallRule -DisplayName "Pedemonte Materiales Server (HTTP)" -ErrorAction SilentlyContinue
Remove-NetFirewallRule -DisplayName "Pedemonte Materiales Server (Descubrimiento LAN)" -ErrorAction SilentlyContinue
New-NetFirewallRule -DisplayName "Pedemonte Materiales Server (HTTP)" -Direction Inbound -Protocol TCP -LocalPort $httpPort -Profile Private -Action Allow | Out-Null
New-NetFirewallRule -DisplayName "Pedemonte Materiales Server (Descubrimiento LAN)" -Direction Inbound -Protocol UDP -LocalPort $discoveryPort -Profile Private -Action Allow | Out-Null

Start-ScheduledTask -TaskName $taskName
Start-Sleep -Seconds 2

try {
    $health = Invoke-RestMethod -Uri "http://127.0.0.1:$httpPort/health" -TimeoutSec 5
    Write-Host "Servidor instalado y activo: v$($health.app_version) (esquema $($health.schema_version))."
    Write-Host "Carpeta de datos: $dataDir"
    Write-Host "Puerto HTTP: $httpPort | Descubrimiento UDP: $discoveryPort"
} catch {
    Write-Warning "La tarea se registro, pero /health no respondio todavia. Verifica que la red este en perfil Privado."
}
