$ErrorActionPreference = 'Stop'
$node = (Get-Command node.exe -CommandType Application | Select-Object -First 1).Source
$major = [int](& $node -p 'parseInt(process.versions.node)')
if ($major -lt 24) { throw 'Instale Node.js 24 o superior' }
$root = Join-Path $env:LOCALAPPDATA 'NexoPosLaboratorio'
$dest = Join-Path $root 'demo-1'
if (Test-Path -LiteralPath $dest) { throw 'La versión ya existe. No se sobrescribe.' }
$stage = Join-Path $root ([guid]::NewGuid().ToString())
New-Item -ItemType Directory -Path $stage -Force | Out-Null
$source = Join-Path $PSScriptRoot '..\src\lib\nexo\staging'
foreach ($file in @("$PSScriptRoot\local.mjs","$source\cash.mjs","$source\stock.mjs")) {
    Copy-Item -LiteralPath $file -Destination $stage
    $target = Join-Path $stage (Split-Path $file -Leaf)
    if ((Get-FileHash $file).Hash -ne (Get-FileHash $target).Hash) { throw 'Copia incompleta' }
}
& $node "$stage\local.mjs" --check
if ($LASTEXITCODE -ne 0) { throw 'Falló la verificación de SQLite' }
Move-Item -LiteralPath $stage -Destination $dest
Write-Output "Ejecute node.exe `"$dest\local.mjs`""
