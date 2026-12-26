# Windows PowerShell 5.1+. The launcher obtains consent and chooses the
# missing runtimes. Nothing is registered with Windows or added to PATH.
param(
    [string]$Destination,
    [switch]$Node,
    [switch]$Python,
    [ValidateSet('x64','arm64')][string]$Architecture
)
$ErrorActionPreference = 'Stop'
if (!$Node -and !$Python) { return }
if ([string]::IsNullOrWhiteSpace($Destination)) { throw 'Specify a runtime destination.' }
if (!$Architecture) {
    # A 32-bit shell can run on a 64-bit host.
    $native = $env:PROCESSOR_ARCHITEW6432
    if (!$native) { $native = $env:PROCESSOR_ARCHITECTURE }
    $Architecture = switch ($native) {
        'AMD64' { 'x64' }
        'ARM64' { 'arm64' }
        default { throw 'Automatic setup requires 64-bit Windows (x64 or ARM64).' }
    }
}
$Architecture = $Architecture.ToLowerInvariant()

# Pin the Windows ZIPs. Node's ZIP includes its license and lets us skip npm.
# https://nodejs.org/dist/v26.15.1/SHASUMS256.txt
$nodeVersion = '26.15.1'
$nodeHashes = @{
    x64 = 'd2547f11d5f9b9d227c73ae32ce7c47ea9acfdf1fe77421268909c5e0c37de1e'
    arm64 = '41319cc1ed09ff2ec785fcc23343867d03e9479c5ebed3546a7fa50fb220729a'
}
# https://www.python.org/downloads/release/python-31411/
$pythonVersion = '3.14.11'
$pythonHashes = @{
    x64 = '52b9775fe08eb7344068fb2ea161482cd78fdccbbe921603271cd60aaaec5964'
    arm64 = 'e3468b4af2bec7dd6390a271f347213b1a18658b0bf33a9d2b73554a2fba536e'
}

function Get-LyvArchive([string]$Url, [string]$Path, [string]$Checksum) {
    $client = [Net.WebClient]::new()
    try { $client.DownloadFile($Url, $Path) }
    finally { $client.Dispose() }
    if ((Get-FileHash -LiteralPath $Path -Algorithm SHA256).Hash -ne $Checksum) {
        throw "SHA-256 verification failed for $Url. Download discarded."
    }
}

Add-Type -AssemblyName System.IO.Compression.FileSystem
$root = [IO.Directory]::CreateDirectory($ExecutionContext.SessionState.Path.GetUnresolvedProviderPathFromPSPath($Destination))
$nodePath = Join-Path $root.FullName 'node.exe'
$license = Join-Path $root.FullName 'node-LICENSE.txt'
$pythonPath = Join-Path $root.FullName 'python'

# An interrupted combined setup may already have completed one runtime.
# Match the executable from the verified ZIP before skipping a new download.
if ($Node -and (Test-Path -LiteralPath $nodePath)) {
    $expected = @{
        x64 = 'b1ace379282a421fdd144e7b4b6870bec23daba268f8919e3405b307d7c5500e'
        arm64 = '149eaec8839d431e279706dd85edb1d3405571a1f70b40cea217ee6500929ba4'
    }
    if (![IO.File]::Exists($license) -or (Get-FileHash -LiteralPath $nodePath -Algorithm SHA256).Hash -ne $expected[$Architecture]) {
        throw "Existing Node.js files don't match this release. Move them out of $($root.FullName) before retrying."
    }
    $Node = $false
}
if ($Python -and (Test-Path -LiteralPath $pythonPath)) {
    $expected = @{
        x64 = 'fc50e7da042c5afdf66de615ddeb8aeea12bbfe098edd81b82340dbd9d8d0da6'
        arm64 = '5e7f9d9a3bdd64974c7536ce5ed02bba467bfa0929aecd42220c4b07f7f5f060'
    }
    foreach ($file in 'python.exe','python314.dll','python314.zip','python314._pth','_sqlite3.pyd','sqlite3.dll','LICENSE.txt') {
        if (![IO.File]::Exists((Join-Path $pythonPath $file))) { throw "Incomplete Python installation. Move $pythonPath aside and retry." }
    }
    if ((Get-FileHash -LiteralPath (Join-Path $pythonPath 'python.exe') -Algorithm SHA256).Hash -ne $expected[$Architecture]) {
        throw "Existing Python files don't match this release. Move $pythonPath aside and retry."
    }
    $Python = $false
}
if (!$Node -and !$Python) { return }
$name = '.setup-' + [Guid]::NewGuid().ToString('N')
$stage = $root.CreateSubdirectory($name)
$oldProtocol = [Net.ServicePointManager]::SecurityProtocol
try {
    [Net.ServicePointManager]::SecurityProtocol = $oldProtocol -bor [Net.SecurityProtocolType]::Tls12
    if ($Node) {
        $bundle = "node-v$nodeVersion-win-$Architecture"
        $zip = Join-Path $stage.FullName 'node.zip'
        Write-Host "Downloading Node.js $nodeVersion for Windows $Architecture..."
        Get-LyvArchive "https://nodejs.org/dist/v$nodeVersion/$bundle.zip" $zip $nodeHashes[$Architecture]
        $archive = [IO.Compression.ZipFile]::OpenRead($zip)
        try {
            foreach ($file in 'LICENSE','node.exe') {
                [IO.Compression.ZipFileExtensions]::ExtractToFile($archive.GetEntry("$bundle/$file"), (Join-Path $stage.FullName $file))
            }
        } finally { $archive.Dispose() }
        # Publish the executable last. Never replace a running or unrelated file.
        $newLicense = Join-Path $stage.FullName 'LICENSE'
        if (![IO.File]::Exists($license)) { [IO.File]::Move($newLicense, $license) }
        elseif ((Get-FileHash -LiteralPath $license).Hash -ne (Get-FileHash -LiteralPath $newLicense).Hash) {
            throw "Existing Node.js license differs. Move $license aside and retry."
        }
        [IO.File]::Move((Join-Path $stage.FullName 'node.exe'), $nodePath)
    }
    if ($Python) {
        $platform = if ($Architecture -eq 'x64') { 'amd64' } else { 'arm64' }
        $zip = Join-Path $stage.FullName 'python.zip'
        Write-Host "Downloading Python $pythonVersion for Windows $Architecture..."
        Get-LyvArchive "https://www.python.org/ftp/python/$pythonVersion/python-$pythonVersion-embed-$platform.zip" $zip $pythonHashes[$Architecture]
        $folder = Join-Path $stage.FullName 'python'
        [IO.Compression.ZipFile]::ExtractToDirectory($zip, $folder)
        [IO.Directory]::Move($folder, $pythonPath)
    }
} finally {
    [Net.ServicePointManager]::SecurityProtocol = $oldProtocol
    if ($stage.Parent.FullName.TrimEnd('\') -eq $root.FullName.TrimEnd('\') -and $stage.Name -eq $name) {
        Remove-Item -LiteralPath $stage.FullName -Recurse -Force
    }
}
