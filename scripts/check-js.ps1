$ErrorActionPreference = 'Stop'
$node = Get-Command node -ErrorAction SilentlyContinue
if (-not $node) {
  Write-Error 'Node.js n?o encontrado no PATH. Instale o Node.js para rodar a verifica??o de JS.'
}
node "$PSScriptRoot/check-js.js"
if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
