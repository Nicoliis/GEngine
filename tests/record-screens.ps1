# Records the editor's screen baselines (tests/baseline/screens.json) from the editor as it is now, or with
# -Kind timing this machine's speed with a 200-document game (tests/baseline/timing.json).
# Usage, from the repository root:  powershell -ExecutionPolicy Bypass -File tests\record-screens.ps1 [-Only <prefix>] [-Kind timing]
# Run it BEFORE moving an area of the editor into editor/elements/ (specs/005-editor-html-elements, FR-024).

param([string]$Only = "", [string]$Kind = "screens")
[Console]::OutputEncoding = [System.Text.Encoding]::UTF8 # Edge writes the page as UTF-8
$root = Split-Path -Parent $PSScriptRoot
$url = "http://127.0.0.1:8000/tests/?record=$Kind"
if ($Only) { $url += "&only=" + [uri]::EscapeDataString($Only) }

$edge = @("${env:ProgramFiles(x86)}\Microsoft\Edge\Application\msedge.exe", "$env:ProgramFiles\Microsoft\Edge\Application\msedge.exe") |
  Where-Object { Test-Path $_ } | Select-Object -First 1
if (-not $edge) { Write-Output "Microsoft Edge was not found."; exit 2 }

$server = $null
try { Invoke-WebRequest -Uri "http://127.0.0.1:8000/" -UseBasicParsing -TimeoutSec 2 | Out-Null }
catch {
  $server = Start-Process python -ArgumentList "-m", "http.server", "8000", "--bind", "127.0.0.1", "--directory", "`"$root`"" -WindowStyle Hidden -PassThru
  Start-Sleep -Seconds 2
}
$profileDir = Join-Path $env:TEMP "enginehtml-record-$PID"
try {
  $dom = & $edge --headless --disable-gpu --no-first-run --virtual-time-budget=120000 "--user-data-dir=$profileDir" --dump-dom $url 2>$null | Out-String
}
finally {
  if ($server) { Stop-Process -Id $server.Id -ErrorAction SilentlyContinue }
  Remove-Item -Recurse -Force $profileDir -ErrorAction SilentlyContinue
}

foreach ($m in [regex]::Matches($dom, '<p class="fail">([^<]*)</p>')) { Write-Output ([System.Net.WebUtility]::HtmlDecode($m.Groups[1].Value)) }
$match = [regex]::Match($dom, '<textarea id="record"[^>]*>([\s\S]*?)</textarea>')
if (-not $match.Success) { Write-Output "Nothing was recorded."; exit 1 }
$json = [System.Net.WebUtility]::HtmlDecode($match.Groups[1].Value)
$target = Join-Path $PSScriptRoot "baseline\$Kind.json"
[System.IO.File]::WriteAllText($target, $json + "`n", (New-Object System.Text.UTF8Encoding $false))
$count = ([regex]::Matches($json, '^ "[^"]+": \{', 'Multiline')).Count
Write-Output "Recorded $count entries into tests\baseline\$Kind.json"
