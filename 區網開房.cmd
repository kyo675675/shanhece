@echo off
chcp 65001 >nul
cd /d "%~dp0"
where node.exe >nul 2>&1 || (
 echo 需先安裝 Node.js 20 或更新版本才能開房。
 pause
 exit /b 1
)
node.exe server.cjs --lan
pause
