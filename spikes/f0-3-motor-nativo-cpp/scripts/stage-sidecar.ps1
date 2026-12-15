# stage-sidecar.ps1 — copia o binário do sidecar nativo para o lugar que o
# Tauri espera, com o sufixo do triplo de plataforma (Seção 4).
#
# O Tauri resolve `externalBin: ["binaries/plotfast-sidecar"]` procurando
# `binaries/plotfast-sidecar-<target-triple>[.exe]`. Este script pega o binário
# gerado por `native/build` (Tarefas 2-3) e o copia para cá.
#
# Uso (a partir da raiz do spike ou de qualquer lugar):
#   pwsh spikes/f0-3-motor-nativo-cpp/scripts/stage-sidecar.ps1
#
# Pré-requisito: `cmake --build native/build` já executado na raiz do repo.

$ErrorActionPreference = "Stop"

# Raiz do spike = diretório-pai de scripts/.
$spikeRoot = Split-Path -Parent $PSScriptRoot
# Raiz do repo = sobe de spikes/<spike>/ até a raiz.
$repoRoot = Resolve-Path (Join-Path $spikeRoot "..\..")

$triple = ((& rustc -Vv) | Select-String '^host:').Line -replace 'host:\s*', ''
if (-not $triple) { throw "não consegui detectar o target triple via rustc -Vv" }

$isWindows = $triple -match 'windows'
$ext = if ($isWindows) { ".exe" } else { "" }

$src = Join-Path $repoRoot "native\build\plotfast_sidecar$ext"
if (-not (Test-Path $src)) {
    throw "sidecar não encontrado em $src. Rode 'cmake --build native/build' primeiro."
}

$name = "plotfast-sidecar-$triple$ext"

# 1. binaries/ — usado pelo bundle (tauri build) e exigido pela config.
$dstDir = Join-Path $spikeRoot "src-tauri\binaries"
New-Item -ItemType Directory -Force -Path $dstDir | Out-Null
Copy-Item $src -Destination (Join-Path $dstDir $name) -Force
Write-Output "sidecar staged: $(Join-Path $dstDir $name)"

# 2. target/debug/ — em `tauri dev` o plugin shell resolve o sidecar ao lado do
#    executável de desenvolvimento (com o sufixo do triplo). Copia para lá se o
#    diretório de debug existir.
$debugDir = Join-Path $spikeRoot "src-tauri\target\debug"
if (Test-Path $debugDir) {
    Copy-Item $src -Destination (Join-Path $debugDir $name) -Force
    Write-Output "sidecar staged (dev): $(Join-Path $debugDir $name)"
}
