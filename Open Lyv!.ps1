param([switch]$NoBrowser)

$ErrorActionPreference = 'Stop'
$address = 'http://127.0.0.1:8780'
$configuredPort = 0
if ([int]::TryParse($env:LYV_PORT, [ref]$configuredPort) -and $configuredPort -ge 1 -and $configuredPort -le 65535) {
    $address = "http://127.0.0.1:$configuredPort"
}

function Test-Lyv {
    try {
        $status = Invoke-RestMethod -UseBasicParsing -Uri "$address/api/status" -TimeoutSec 2
        return $status.product -eq 'Lyv! by Mymio'
    } catch {
        return $false
    }
}

try {
    if (-not (Test-Lyv)) {
        $node = Get-Command node -CommandType Application -ErrorAction SilentlyContinue | Select-Object -First 1
        if (-not $node) { throw 'Install Node.js 22 or newer, then open Lyv! again.' }
        $version = [version]((& $node.Source --version).TrimStart('v'))
        if ($version.Major -lt 22) { throw 'Lyv! requires Node.js 22 or newer.' }
        $data = Join-Path $PSScriptRoot '.local'
        New-Item -ItemType Directory -Path $data -Force | Out-Null
        $process = Start-Process -FilePath $node.Source -ArgumentList 'server.mjs' -WorkingDirectory $PSScriptRoot -WindowStyle Hidden -PassThru `
            -RedirectStandardOutput (Join-Path $data 'server.log') -RedirectStandardError (Join-Path $data 'server-error.log')
        $ready = $false
        for ($attempt = 0; $attempt -lt 20 -and -not $process.HasExited; $attempt++) {
            if (Test-Lyv) { $ready = $true; break }
            Start-Sleep -Milliseconds 200
        }
        if (-not $ready) { throw "Lyv! could not start at $address. Open the .local folder to check server-error.log." }
    }
    Write-Output "Lyv! by Mymio is ready at $address"
    if (-not $NoBrowser) { Start-Process $address }
} catch {
    Write-Error $_.Exception.Message
    exit 1
}
