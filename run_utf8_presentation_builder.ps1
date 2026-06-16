$ErrorActionPreference = "Stop"
$root = Split-Path -Parent $MyInvocation.MyCommand.Path
$scriptPath = Join-Path $root "build_defense_presentation.ps1"
$text = [System.IO.File]::ReadAllText($scriptPath, [System.Text.Encoding]::UTF8)
Invoke-Expression $text
