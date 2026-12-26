# Windows PowerShell 5.1 treats Start-Process working directories and log
# destinations as wildcard patterns. Redirect only stderr since its duplicate
# path check expands brackets again when both streams are redirected.
function Get-ProcessDirectory([string]$Directory) {
    return [Management.Automation.WildcardPattern]::Escape($Directory)
}

function Get-ProcessLogPath([string]$Directory, [string]$Name) {
    $path = Join-Path $Directory $Name
    # PowerShell only resolves escaped redirects reliably for existing files.
    if (![IO.File]::Exists($path)) { [IO.File]::Open($path, 'OpenOrCreate', 'Write').Dispose() }
    return [Management.Automation.WildcardPattern]::Escape($path)
}
