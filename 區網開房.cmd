@echo off
setlocal
chcp 65001 >nul
title Shanhece V3 - Host
pushd "%~dp0" || goto failed
if not exist "server.cjs" goto missing
set "NODE_BIN=node.exe"
if exist "%ProgramFiles%\nodejs\node.exe" set "NODE_BIN=%ProgramFiles%\nodejs\node.exe"
"%NODE_BIN%" -e "process.exit(Number(process.versions.node.split('.')[0]) >= 20 ? 0 : 1)"
if errorlevel 1 goto neednode
echo 正在啟動山河策 V3，請保留此視窗。
"%NODE_BIN%" server.cjs --lan --open
if errorlevel 1 goto failed
exit /b 0

:missing
echo 找不到 server.cjs，請先完整解壓縮房主包，再從同一個資料夾執行。
goto failed
:neednode
echo 請安裝 Node.js 20 或更新版本，再重新開房。
:failed
echo 開房失敗，請查看上方訊息。
pause
exit /b 1
