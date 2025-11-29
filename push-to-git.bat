@echo off
cd /d "%~dp0"
echo ========================================
echo Pushing to Git Repository
echo ========================================
echo.

echo Step 1: Checking git status...
git status
echo.

echo Step 2: Adding all changes...
git add .
echo.

echo Step 3: Committing changes...
git commit -m "Fix: Resolve multiple bugs - race condition in API key rotation, infinite loop in translateWithAI, JSON parsing issues, and audio URL handling. Improve search functionality and UI colors. Add start-app.bat to bypass PowerShell execution policy."
echo.

echo Step 4: Setting remote (if needed)...
git remote remove origin 2>nul
git remote add origin https://github.com/nnt7733/Hoc-V-Tra.git
echo.

echo Step 5: Pushing to main branch...
git branch -M main
git push -u origin main
echo.

echo ========================================
echo Done!
echo ========================================
pause



