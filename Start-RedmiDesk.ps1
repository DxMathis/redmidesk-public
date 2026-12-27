$ErrorActionPreference = 'Stop'
Set-Location -LiteralPath $PSScriptRoot
$packaged = Join-Path $PSScriptRoot 'RedmiDesk.exe'
if (Test-Path -LiteralPath $packaged) {
    Start-Process -FilePath $packaged -WorkingDirectory $PSScriptRoot
    exit
}
$electron = (Get-Command electron -ErrorAction SilentlyContinue).Source
if (-not $electron) { throw 'Install an Electron runtime first; see README.md.' }
& $electron (Join-Path $PSScriptRoot 'desktop')
exit $LASTEXITCODE
