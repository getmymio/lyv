param([switch]$NoBrowser, [switch]$Trivioza, [switch]$Launchpad, [switch]$FromCore,
      [switch]$Interactive, [switch]$NoTray, [switch]$Tools)

$ErrorActionPreference = 'Stop'
$address = 'http://127.0.0.1:8780'
$configuredPort = 0
if ($env:LYV_PORT) {
    if (![int]::TryParse($env:LYV_PORT, [ref]$configuredPort) -or $configuredPort -lt 1 -or $configuredPort -gt 65535) {
        throw 'Choose a LYV_PORT between 1 and 65535.'
    }
    $address = "http://127.0.0.1:$configuredPort"
}

$browserAddress = $address
$runtime = Join-Path $PSScriptRoot '.runtime'
$installer = Join-Path $PSScriptRoot 'tools\setup-runtime.ps1'
$nodePath = Join-Path $runtime 'node.exe'
$shell = Join-Path $env:SystemRoot 'System32\WindowsPowerShell\v1.0\powershell.exe'

function Start-SharedCore {
    $core = Join-Path $PSScriptRoot 'launcher\core.ps1'
    if (![IO.File]::Exists($core)) { return $false }
    # Register this folder even if the other product already owns the tray.
    $arguments = @('-NoProfile', '-STA', '-ExecutionPolicy', 'RemoteSigned', '-File',
                   ('"{0}"' -f $core), '-Register', 'lyv', '-Background')
    $child = $null
    $ready = $null
    try {
        $child = Start-Process -FilePath $shell -ArgumentList $arguments -WorkingDirectory $working -WindowStyle Hidden -PassThru
        for ($attempt = 0; $attempt -lt 80; $attempt++) {
            if ([Threading.EventWaitHandle]::TryOpenExisting('Local\Mymio.Core.Ready.v1', [ref]$ready)) {
                try { if ($ready.WaitOne(0)) { return $true } }
                finally { $ready.Dispose() }
            }
            if ($child.HasExited) { break }
            Start-Sleep -Milliseconds 100
        }
    } catch {
        Write-Warning "Mymio Core could not start. $($_.Exception.Message)"
    } finally {
        if ($child) { $child.Dispose() }
    }
    return $false
}

function Find-LyvNode {
    $candidates = @($nodePath) + @(Get-Command node.exe -CommandType Application -ErrorAction SilentlyContinue | Select-Object -ExpandProperty Source)
    foreach ($path in $candidates) {
        if (![IO.File]::Exists($path)) { continue }
        try {
            $version = & $path --version
            if ($LASTEXITCODE -eq 0 -and $version -match '^v(\d+)\.' -and [int]$Matches[1] -ge 22) { return $path }
        } catch { continue }
    }
}

function Find-LyvPython([string]$Node) {
    $result = & $Node (Join-Path $PSScriptRoot 'tools\check-setup.mjs') --python
    if ($LASTEXITCODE -ne 0) { throw 'Cannot check this Lyv installation. Extract the complete ZIP before starting.' }
    return $result | ConvertFrom-Json
}

function Confirm-LyvDownload([string]$Question) {
    if (!$Interactive -or $FromCore) { return $false }
    Write-Host 'Setup saves files in the Lyv .runtime folder only. No administrator access needed.'
    $answer = Read-Host "$Question [Y/n]"
    return $answer.Trim() -in @('', 'Y', 'Yes')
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
    if (!(Test-Path -LiteralPath (Join-Path $PSScriptRoot 'server.mjs') -PathType Leaf)) {
        throw 'Extract the entire Lyv ZIP into a writable folder before opening the launcher.'
    }
    . (Join-Path $PSScriptRoot 'mymio-core\paths.ps1')
    $working = Get-ProcessDirectory $PSScriptRoot
    if ($env:LYV_DATA -and ![IO.Path]::IsPathRooted($env:LYV_DATA)) {
        $env:LYV_DATA = [IO.Path]::GetFullPath((Join-Path $PSScriptRoot $env:LYV_DATA))
    }
    $data = if ($env:LYV_DATA) { Split-Path -Parent $env:LYV_DATA } else { Join-Path $PSScriptRoot '.local' }
    $node = Find-LyvNode
    if (-not (Test-Lyv)) {
        if (!$node -and (Confirm-LyvDownload 'Download Node.js from nodejs.org to run Lyv?')) {
            & $installer -Destination $runtime -Node
            $node = Find-LyvNode
        }
        if (!$node) { throw 'Lyv needs Node.js 22 or newer. Install it from https://nodejs.org/ or use the portable Windows ZIP.' }
        [IO.Directory]::CreateDirectory($data) | Out-Null
        $python = Find-LyvPython $node
        $skip = Join-Path $data 'skip-optional-python'
        if (!$python -and !$env:LYV_PYTHON -and $Interactive -and !$FromCore -and ($Trivioza -or ![IO.File]::Exists($skip))) {
            if (Confirm-LyvDownload 'Also download Python from python.org for Trivioza game shows?') {
                try {
                    & $installer -Destination $runtime -Python
                    $python = Find-LyvPython $node
                } catch { Write-Warning "Optional Python setup failed. $($_.Exception.Message)" }
            } else { [IO.File]::WriteAllText($skip, 'Use setup-runtime.ps1 -Python to enable Trivioza later.') }
        }
        if ($python) { $env:LYV_PYTHON = $python }
        else { Write-Warning 'Trivioza needs Python 3.11 with SQLite. Other Lyv tools can still run.' }
        $serverId = & $node (Join-Path $PSScriptRoot 'tools\start-desktop.mjs')
        if ($LASTEXITCODE -ne 0 -or !$serverId) { throw 'Could not launch Lyv. Check that the extracted folder is writable.' }
        $process = Get-Process -Id ([int]$serverId) -ErrorAction SilentlyContinue
        $ready = $false
        for ($attempt = 0; $attempt -lt 20 -and $process -and -not $process.HasExited; $attempt++) {
            if (Test-Lyv) { $ready = $true; break }
            Start-Sleep -Milliseconds 200
        }
        if (-not $ready) { throw "Lyv could not start at $address. Check whether the port is in use and read $data\server-error.log." }
    }
    if ($node) { $env:LYV_NODE = $node }
    if (!$FromCore -and !$NoTray -and !(Start-SharedCore)) {
        $tray = Join-Path $PSScriptRoot 'mymio-core\tray.ps1'
        Start-Process -FilePath $shell -ArgumentList '-NoProfile', '-STA', '-ExecutionPolicy', 'Bypass', '-File', ('"{0}"' -f $tray) -WorkingDirectory $working -WindowStyle Hidden
    }
    Write-Output "Lyv! by Mymio is ready at $browserAddress"
    if (-not $NoBrowser) {
        $page = if ($Tools) { $browserAddress + '/start.html' }
                elseif ($Trivioza) { $browserAddress + '/live/trivioza/?mode=rehearsal' }
                elseif ($Launchpad) { $browserAddress + '/?mode=rehearsal#launchpad' }
                else { $browserAddress }
        Start-Process $page
    }
} catch {
    [Console]::Error.WriteLine($_.Exception.Message)
    exit 1
}
