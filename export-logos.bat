@echo off
chcp 65001 >nul
echo Creating the logo images, please wait...
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0branding\export-png.ps1"
if errorlevel 1 goto end
start "" "%~dp0branding\logo\png"
:end
pause
