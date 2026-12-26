@echo off
setlocal DisableDelayedExpansion
powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%~dp0Open Lyv!.ps1" -Interactive
if errorlevel 1 pause
