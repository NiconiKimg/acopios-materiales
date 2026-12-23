# Desinstalador de pedemonte-server para Windows (preserva datos y backups)
# Ejecutar como Administrador.

$ErrorActionPreference = "Stop"

$identity = [Security.Principal.WindowsIdentity]::GetCurrent()
$principal = New-Object Security.Principal.WindowsPrincipal($identity)
if (-not $principal.IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)) {
    throw "Ejecuta este script en PowerShell como Administrador."
}

$taskName = "PedemonteMaterialesServer"
$installDir = Join-Path $env:ProgramFiles "PedemonteMateriales\Server"
$dataDir = Join-Path $env:ProgramData "PedemonteMateriales"

if (Get-ScheduledTask -TaskName $taskName -ErrorAction SilentlyContinue) {
    Stop-ScheduledTask -TaskName $taskName -ErrorAction SilentlyContinue
    Unregister-ScheduledTask -TaskName $taskName -Confirm:$false
}

Get-Process -Name "pedemonte-server" -ErrorAction SilentlyContinue | Stop-Process -Force -ErrorAction SilentlyContinue
Remove-NetFirewallRule -DisplayName "Pedemonte Materiales Server (HTTP)" -ErrorAction SilentlyContinue
Remove-NetFirewallRule -DisplayName "Pedemonte Materiales Server (Descubrimiento LAN)" -ErrorAction SilentlyContinue

if (Test-Path $installDir) {
    Remove-Item -Recurse -Force $installDir
}

Write-Host "Servicio y reglas de firewall eliminados."
Write-Host "Los datos y backups se conservaron intactos en: $dataDir"
