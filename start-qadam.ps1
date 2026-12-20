param([int]$WebPort = 3100, [int]$ApiPort = 8100)
$ErrorActionPreference = "Stop"
$env:NEXT_PUBLIC_API_URL = "http://localhost:$ApiPort"
$env:PUBLIC_API_URL = $env:NEXT_PUBLIC_API_URL
$env:FRONTEND_URL = "http://localhost:$WebPort"

$ProjectRoot = $PSScriptRoot
$CodexPython = Join-Path $env:USERPROFILE ".cache\codex-runtimes\codex-primary-runtime\dependencies\python\python.exe"
$PythonCandidates = @(
    (Join-Path $ProjectRoot ".venv\Scripts\python.exe"),
    $CodexPython,
    "python.exe"
)

$Python = $null
foreach ($Candidate in $PythonCandidates) {
    try {
        & $Candidate --version *> $null
        if ($LASTEXITCODE -eq 0) {
            $Python = $Candidate
            break
        }
    } catch { }
}

if (-not $Python) {
    throw "Python 3.12 is required. Install it and run this script again."
}

$SitePackages = Join-Path $ProjectRoot ".venv\Lib\site-packages"
if (Test-Path $SitePackages) {
    $env:PYTHONPATH = $SitePackages
}

$envPath = Join-Path $ProjectRoot "backend\.env"
if (-not (Test-Path $envPath)) {
    & $Python -c "import secrets,sys,base64; from pathlib import Path; p=Path(sys.argv[1]); p.open('x').write('JWT_SECRET='+secrets.token_urlsafe(48)+'\nOAUTH_TOKEN_ENCRYPTION_KEY='+base64.urlsafe_b64encode(secrets.token_bytes(32)).decode()+'\n')" $envPath
    if ($LASTEXITCODE -ne 0) { throw "Backend configuration could not be created." }
}
if (-not (Select-String -LiteralPath $envPath -Pattern '^OAUTH_TOKEN_ENCRYPTION_KEY=.+')) {
    & $Python -c "import secrets,sys,base64; open(sys.argv[1],'a').write('\nOAUTH_TOKEN_ENCRYPTION_KEY='+base64.urlsafe_b64encode(secrets.token_bytes(32)).decode()+'\n')" $envPath
    if ($LASTEXITCODE) { throw "Could not initialize token encryption." }
}
$Next = Join-Path $ProjectRoot "node_modules\.bin\next.cmd"
if (-not (Test-Path $Next)) {
    throw "Frontend dependencies are missing. Run: pnpm install"
}

function Test-Port([int]$Port) {
    try { $socket = [Net.Sockets.TcpClient]::new("127.0.0.1",$Port); $socket.Dispose(); return $true } catch { return $false }
}

$Backend = Join-Path $ProjectRoot "backend"
if (-not (Test-Port $ApiPort)) {
    Push-Location $Backend
    try {
        & $Python -m app.migrate
        if ($LASTEXITCODE) { throw "Migration failed" }
    } finally { Pop-Location }
    Start-Process -FilePath $Python `
        -ArgumentList "-m", "uvicorn", "app.main:app", "--host", "127.0.0.1", "--port", "$ApiPort", "--no-access-log" `
        -WorkingDirectory (Join-Path $ProjectRoot "backend") `
        -WindowStyle Hidden
}

$WorkerFile = Join-Path $Backend ".worker.pid"
$WorkerRunning = (Test-Path $WorkerFile) -and (Get-Process -Id ([int](Get-Content $WorkerFile)) -ErrorAction SilentlyContinue)
if (-not $WorkerRunning) {
    $Worker = Start-Process -FilePath $Python -ArgumentList "-m","app.worker" -WorkingDirectory $Backend -WindowStyle Hidden -PassThru -RedirectStandardError (Join-Path $Backend "worker.log")
    Set-Content $WorkerFile $Worker.Id
}
if (-not (Test-Port $WebPort)) {
    Start-Process -FilePath $Next `
        -ArgumentList "dev", "--hostname", "127.0.0.1", "--port", "$WebPort" `
        -WorkingDirectory $ProjectRoot `
        -WindowStyle Hidden
}

$Deadline = (Get-Date).AddSeconds(45)
do {
    Start-Sleep -Milliseconds 500
    $FrontendReady = Test-Port $WebPort
    $BackendReady = Test-Port $ApiPort
} until (($FrontendReady -and $BackendReady) -or (Get-Date) -ge $Deadline)

if (-not ($FrontendReady -and $BackendReady)) {
    throw "Auezov KazSMM did not start in 45 seconds. Check ports $WebPort and $ApiPort."
}

Write-Host "Auezov KazSMM is running:" -ForegroundColor Green
Write-Host "  Website: http://localhost:$WebPort"
Write-Host "  API:     http://localhost:$ApiPort/docs"



