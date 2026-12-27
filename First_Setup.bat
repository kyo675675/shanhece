@echo off
setlocal
cd /d "%~dp0server"
where node >nul 2>&1 || (echo Install Node.js 22.13 or newer LTS from nodejs.org first. & pause & exit /b 1)
where npm >nul 2>&1 || (echo npm not found. Reinstall Node.js with npm. & pause & exit /b 1)
call npm install --omit=dev --ignore-scripts
if errorlevel 1 (echo Dependency installation failed. & pause & exit /b 1)
node setup.cjs
pause
