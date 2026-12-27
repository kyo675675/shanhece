@echo off
cd /d "%~dp0server"
node control.cjs backup
pause
