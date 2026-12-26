$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
. (Join-Path $PSScriptRoot 'paths.ps1')
$workspace = if ($env:LYV_DATA) {
    if ([IO.Path]::IsPathRooted($env:LYV_DATA)) { $env:LYV_DATA }
    else { Join-Path $root $env:LYV_DATA }
} else { Join-Path $root '.local\workspace.json' }
$workspace = [IO.Path]::GetFullPath($workspace)
# In a combined installation both desktop entry points go to the same
# supervisor. It owns the Heart runtime and the independent quiz worker.
$yapRoot = $env:MYMIO_YAP_ROOT
# Preserve the original paired desktop layout. An extracted Lyv-main or
# portable download must never load code from an arbitrary adjacent folder.
if (!$yapRoot -and (Split-Path -Leaf $root) -eq 'lyv!' -and !(Test-Path -LiteralPath (Join-Path $root '.runtime\node.exe'))) {
    $yapRoot = Join-Path (Split-Path -Parent $root) 'mymio'
}
if ($yapRoot) {
    $entry = Join-Path $yapRoot 'bootstrap\tray.py'
    $pythonw = Join-Path $yapRoot '.venv\Scripts\pythonw.exe'
    if ((Test-Path -LiteralPath $pythonw -PathType Leaf) -and
        (Test-Path -LiteralPath $entry -PathType Leaf) -and
        (Test-Path -LiteralPath (Join-Path $yapRoot 'bootstrap\desktop_core.py') -PathType Leaf) -and
        (Test-Path -LiteralPath (Join-Path $yapRoot 'bootstrap\desktop_home.py') -PathType Leaf) -and
        (Test-Path -LiteralPath (Join-Path $yapRoot 'core\mymio_heart\app.py') -PathType Leaf)) {
        try {
            $env:MYMIO_LYV_ROOT = $root
            $env:MYMIO_YAP_ROOT = [IO.Path]::GetFullPath($yapRoot)
            $env:LYV_DATA = $workspace
            Start-Process -FilePath $pythonw -ArgumentList ('"{0}"' -f $entry), '--from-lyv' -WorkingDirectory (Get-ProcessDirectory $yapRoot) -WindowStyle Hidden
            exit 0
        } catch {
            Write-Warning 'Could not open the shared MyMio Core. Starting the standalone quiz service.'
        }
    }
}
$descriptor = $workspace + '.core.json'
$port = if ($env:LYV_PORT) { [int]$env:LYV_PORT } else { 8780 }
$desktop = "$workspace.$port.desktop"
$logs = Split-Path -Parent $workspace
$identity = [Text.Encoding]::UTF8.GetBytes($workspace.ToLowerInvariant())
$sha = [Security.Cryptography.SHA256]::Create()
try { $instanceKey = [BitConverter]::ToString($sha.ComputeHash($identity)).Replace('-', '') }
finally { $sha.Dispose() }
$mutex = [Threading.Mutex]::new($false, 'Local\MyMioCore-' + $instanceKey)
try { $hasTray = $mutex.WaitOne(0) }
catch [Threading.AbandonedMutexException] { $hasTray = $true }
if (!$hasTray) {
    $mutex.Dispose()
    exit 0
}

function Get-Core {
    try {
        $info = Get-Content -LiteralPath $descriptor -Raw -ErrorAction Stop | ConvertFrom-Json
        if ($info.product -ne 'MyMio Core' -or $info.version -ne 1 -or $info.port -lt 1 -or $info.port -gt 65535) { return }
        $base = 'http://127.0.0.1:' + [int]$info.port
        $health = Invoke-RestMethod -UseBasicParsing -TimeoutSec 1 -Uri ($base + '/health')
        if ($health.product -eq $info.product -and $health.version -eq $info.version -and $health.instance -eq $info.instance) {
            return $info
        }
    } catch { }
}

function Start-Core {
    if ((Get-Core) -or ($script:agent -and !$script:agent.HasExited)) { return }
    $node = Join-Path $root '.runtime\node.exe'
    if ($env:LYV_NODE) { $node = $env:LYV_NODE }
    elseif (![IO.File]::Exists($node)) { $node = (Get-Command node.exe -CommandType Application -ErrorAction SilentlyContinue | Select-Object -First 1).Source }
    $python = $null
    if ($node) {
        $python = & $node (Join-Path $root 'tools\check-setup.mjs') --python | ConvertFrom-Json
    } elseif ($env:LYV_PYTHON) {
        $python = $env:LYV_PYTHON
    } else {
        $python = (Get-Command python.exe -CommandType Application -ErrorAction SilentlyContinue | Where-Object Source -NotLike '*\Microsoft\WindowsApps\*' | Select-Object -First 1).Source
    }
    if (!$python) {
        $script:trayStatus.Text = 'Install Python 3.11 or newer'
        return
    }
    try {
        $entry = Join-Path $PSScriptRoot 'agent.py'
        $script:agent = Start-Process -FilePath $python -ArgumentList '-I', '-B', ('"{0}"' -f $entry), ('"{0}"' -f $workspace) -WorkingDirectory (Get-ProcessDirectory $root) -WindowStyle Hidden -PassThru `
            -RedirectStandardError (Get-ProcessLogPath $logs 'mymio-core-error.log')
        $script:trayStatus.Text = 'Starting'
    } catch {
        $script:trayStatus.Text = 'Could not start MyMio Core'
    }
}

function Update-CoreTray {
    $script:stopLyv.Enabled = [IO.File]::Exists($desktop)
    $online = [bool](Get-Core)
    $working = !$online -and $script:agent -and !$script:agent.HasExited
    $script:openQuiz.Enabled = $online
    $script:startAgent.Enabled = !$online -and !$working
    if ($online) { $script:trayStatus.Text = 'Ready' }
    elseif ($working) { $script:trayStatus.Text = 'Starting' }
    elseif ($script:trayStatus.Text -in @('Ready', 'Starting')) { $script:trayStatus.Text = 'Stopped. See logs for details.' }
    $script:trayIcon.Text = if ($online) { 'MyMio Core - Ready' } else { 'MyMio Core' }
}

function Open-LyvDesk([string]$Switch) {
    $launcher = Join-Path $root 'Open Lyv!.ps1'
    $launchArgs = @('-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', ('"{0}"' -f $launcher), '-FromCore')
    if ($Switch) { $launchArgs += $Switch }
    Start-Process -FilePath 'powershell.exe' -ArgumentList $launchArgs -WorkingDirectory (Get-ProcessDirectory $root) -WindowStyle Hidden
}

function Stop-LyvDesk {
    $answer = [Windows.Forms.MessageBox]::Show('Stop Lyv and disconnect its active displays and controllers? MyMio Core will keep running.', 'Stop Lyv!', 'YesNo', 'Question')
    if ($answer -eq 'Yes' -and [IO.File]::Exists($desktop)) {
        Remove-Item -LiteralPath $desktop
    }
}

function Quit-CoreTray {
    $info = Get-Core
    if ($info) {
        try {
            $address = 'http://127.0.0.1:' + [int]$info.port + '/quit'
            Invoke-RestMethod -UseBasicParsing -Method Post -TimeoutSec 4 -Uri $address -Headers @{'X-Mymio-Core-Token'=$info.token} | Out-Null
        } catch {
            $script:trayStatus.Text = 'Could not stop MyMio Core'
            return
        }
    } elseif ($script:agent -and !$script:agent.HasExited) {
        $script:trayStatus.Text = 'Wait for MyMio Core to finish starting'
        return
    }
    $context.ExitThread()
}

try {
    Add-Type -AssemblyName System.Windows.Forms
    Add-Type -AssemblyName System.Drawing
    [IO.Directory]::CreateDirectory($logs) | Out-Null
    $context = [Windows.Forms.ApplicationContext]::new()
    $menu = [Windows.Forms.ContextMenuStrip]::new()
    $script:trayStatus = $menu.Items.Add('Starting')
    $script:trayStatus.Enabled = $false
    $menu.Items.Add('Open Lyv!').add_Click({ Open-LyvDesk })
    $menu.Items.Add('Open Launchpad').add_Click({ Open-LyvDesk '-Launchpad' })
    $script:openQuiz = $menu.Items.Add('Open Trivioza')
    $script:openQuiz.Enabled = $false
    $script:openQuiz.add_Click({ Open-LyvDesk '-Trivioza' })
    $script:startAgent = $menu.Items.Add('Start MyMio Core')
    $script:startAgent.add_Click({ Start-Core })
    $menu.Items.Add('Open logs').add_Click({ Start-Process -FilePath $logs })
    $script:stopLyv = $menu.Items.Add('Stop Lyv! server')
    $script:stopLyv.add_Click({ Stop-LyvDesk })
    $menu.Items.Add('Quit MyMio Core').add_Click({ Quit-CoreTray })
    $script:trayIcon = [Windows.Forms.NotifyIcon]::new()
    $script:trayIcon.Icon = [Drawing.SystemIcons]::Application
    $script:trayIcon.Text = 'MyMio Core'
    $script:trayIcon.ContextMenuStrip = $menu
    $script:trayIcon.add_DoubleClick({ Open-LyvDesk })
    $script:trayIcon.Visible = $true

    $timer = [Windows.Forms.Timer]::new()
    $timer.Interval = 1200
    $timer.add_Tick({ Update-CoreTray })
    Start-Core
    Update-CoreTray
    $timer.Start()
    [Windows.Forms.Application]::Run($context)
} finally {
    if ($timer) { $timer.Dispose() }
    if ($script:trayIcon) {
        $script:trayIcon.Visible = $false
        $script:trayIcon.Dispose()
    }
    if ($menu) { $menu.Dispose() }
    if ($context) { $context.Dispose() }
    $mutex.ReleaseMutex()
    $mutex.Dispose()
}
