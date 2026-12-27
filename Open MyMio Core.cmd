@echo off
setlocal DisableDelayedExpansion
if exist "%~dp0Open Mymio.cmd" "%~dp0Open Mymio.cmd"
start "" "%SystemRoot%\System32\WindowsPowerShell\v1.0\powershell.exe" -NoProfile -STA -WindowStyle Hidden -ExecutionPolicy Bypass -File "%~dp0mymio-core\tray.ps1"
