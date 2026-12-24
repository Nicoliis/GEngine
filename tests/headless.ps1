# Runs tests/index.html in the installed Microsoft Edge without a window and prints the result.
# Usage, from the repository root:  powershell -File tests\headless.ps1
# Exit code 0 only when every test passed. Starts the local server itself if none is running,
# and stops only the server it started.

$root = Split-Path -Parent $PSScriptRoot
$url = "http://127.0.0.1:8000/tests/"

$edge = @("${env:ProgramFiles(x86)}\Microsoft\Edge\Application\msedge.exe", "$env:ProgramFiles\Microsoft\Edge\Application\msedge.exe") |
  Where-Object { Test-Path $_ } | Select-Object -First 1
if (-not $edge) { Write-Output "Microsoft Edge was not found."; exit 2 }

$server = $null
try { Invoke-WebRequest -Uri "http://127.0.0.1:8000/" -UseBasicParsing -TimeoutSec 2 | Out-Null }
catch {
  $server = Start-Process python -ArgumentList "-m", "http.server", "8000", "--bind", "127.0.0.1", "--directory", "`"$root`"" -WindowStyle Hidden -PassThru
  Start-Sleep -Seconds 2
}

$profileDir = Join-Path $env:TEMP "enginehtml-tests-$PID"
try {
  $dom = & $edge --headless --disable-gpu --no-first-run --virtual-time-budget=120000 "--user-data-dir=$profileDir" --dump-dom $url 2>$null | Out-String
}
finally {
  if ($server) { Stop-Process -Id $server.Id -ErrorAction SilentlyContinue }
  Remove-Item -Recurse -Force $profileDir -ErrorAction SilentlyContinue
}

$summary = [regex]::Match($dom, '<p id="summary">([^<]*)</p>').Groups[1].Value
foreach ($m in [regex]::Matches($dom, '<p class="fail">([^<]*)</p>')) { Write-Output ([System.Net.WebUtility]::HtmlDecode($m.Groups[1].Value)) }
if (-not $summary) { Write-Output "The test page did not report a result."; exit 2 }
Write-Output $summary
if ($summary -match '^\d+ passed, 0 failed$') { exit 0 } else { exit 1 }
