@echo off
cd /d "%~dp0"
echo Starting Vocabulary Flashcard App...
echo.
echo Step 1: Cleaning up old processes...
taskkill /F /IM node.exe /T >nul 2>&1
taskkill /F /IM electron.exe /T >nul 2>&1
timeout /t 2 /nobreak >nul
echo.
echo Step 2: Starting app...
echo Note: Using cmd.exe to bypass PowerShell execution policy...
cmd /c "npm run electron:dev"
pause

