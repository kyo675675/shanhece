@echo off
setlocal
cd /d "%~dp0server"
if not exist config.local.json (echo Run First_Setup.bat first. & pause & exit /b 1)
if not exist node_modules\ws (echo Run First_Setup.bat first. & pause & exit /b 1)
node host.cjs
if errorlevel 1 pause
