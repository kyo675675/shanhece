@echo off
chcp 65001 >nul
setlocal
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 (
  echo Node.js was not found. Please install it and reopen this file.
  pause
  exit /b 2
)
echo [1/2] Full battle fairness QA - 5696 battles
node "%~dp0battle_qa_r2.cjs"
if errorlevel 1 goto failed
echo [2/2] Withdrawal, morale and siege focused QA - 3360 battles
node "%~dp0diagnostics\battle-fix-r2\focused.cjs"
if errorlevel 1 goto failed
echo.
echo Test execution finished. Review Battle_QA_R2_Results and Battle_QA_R2_Focused.
echo Completion does NOT mean every balance test passed.
pause
exit /b 0
:failed
echo.
echo QA execution returned an error. Please send a screenshot of this window.
pause
exit /b 1
