# Build from a committed source tree. Never collect files from a working
# installation, which can hold live tokens, recordings and private data.
param(
    [string]$OutputDirectory = (Join-Path (Split-Path -Parent $PSScriptRoot) 'release'),
    [ValidateSet('x64','arm64')][string]$Architecture = 'x64',
    [string]$Ref = 'HEAD'
)
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.IO.Compression
Add-Type -AssemblyName System.IO.Compression.FileSystem
$repository = Split-Path -Parent $PSScriptRoot
$output = [IO.Directory]::CreateDirectory($ExecutionContext.SessionState.Path.GetUnresolvedProviderPathFromPSPath($OutputDirectory))
$final = Join-Path $output.FullName "Lyv-Windows-$Architecture.zip"
if ([IO.File]::Exists($final)) { throw "Choose a clean output directory. $final already exists." }
$name = 'lyv-build-' + [Guid]::NewGuid().ToString('N')
$temp = [IO.DirectoryInfo]::new([IO.Path]::GetTempPath())
$stage = $temp.CreateSubdirectory($name)
try {
    $source = Join-Path $stage.FullName 'source.zip'
    $tree = Join-Path $stage.FullName 'Lyv'
    $bundle = Join-Path $stage.FullName 'bundle.zip'
    $files = @('LICENSE','README.md','docs/mymio-split.md','docs/rage-climber.md','Open Lyv!.cmd','Open Lyv!.ps1',
        'Open MyMio Core.cmd','Open Mymio.cmd','launcher','package.json','server.mjs','src','public','mymio-core','vendor',
        'tools/setup-runtime.ps1','tools/check-setup.mjs','tools/start-desktop.mjs','tools/streamdeck')
    & git -C $repository archive --format=zip "--output=$source" $Ref -- @files
    if ($LASTEXITCODE) { throw 'Cannot export the requested Git tree.' }
    [IO.Compression.ZipFile]::ExtractToDirectory($source, $tree)
    $runtime = Join-Path $tree '.runtime'
    & (Join-Path $tree 'tools\setup-runtime.ps1') -Destination $runtime -Node -Python -Architecture $Architecture
    if ($Architecture -eq 'x64' -or $env:PROCESSOR_ARCHITECTURE -eq 'ARM64') {
        & (Join-Path $runtime 'node.exe') (Join-Path $tree 'tools\check-setup.mjs') --require-media
        if ($LASTEXITCODE) { throw 'Game media or required application files are missing.' }
    }

    # Write forward slash paths even with Windows PowerShell 5.1. Include
    # .runtime explicitly and leave no partial release file after a failed build.
    $zip = [IO.Compression.ZipFile]::Open($bundle, 'Create')
    try {
        foreach ($entry in [IO.Directory]::EnumerateFiles($tree,'*',[IO.SearchOption]::AllDirectories)) {
            $path = 'Lyv/' + $entry.Substring($tree.Length+1).Replace('\','/')
            if ($path -match '(^|/)(\.local|\.git|\.venv|\.env|__pycache__)(/|$)|\.(sqlite|pem|key|log)$|\.core\.json$') {
                throw "Unexpected private file in Git archive: $path"
            }
            [IO.Compression.ZipFileExtensions]::CreateEntryFromFile($zip,$entry,$path,'Optimal') | Out-Null
        }
    } finally { $zip.Dispose() }
    [IO.File]::Move($bundle,$final)
    $hash = (Get-FileHash -LiteralPath $final -Algorithm SHA256).Hash.ToLowerInvariant()
    [IO.File]::WriteAllText("$final.sha256", "$hash  $([IO.Path]::GetFileName($final))`n", [Text.Encoding]::ASCII)
    Write-Host "Ready: $final"
} finally {
    if ($stage.Parent.FullName.TrimEnd('\') -eq $temp.FullName.TrimEnd('\') -and $stage.Name -eq $name) {
        $stage.Delete($true)
    }
}
