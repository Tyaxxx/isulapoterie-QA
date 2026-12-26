@echo off
chcp 65001 >nul
echo Creating the business card image, please wait...
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0branding\business-card\export-card.ps1"
if errorlevel 1 goto end
start "" "%~dp0branding\business-card\export"
:end
pause
