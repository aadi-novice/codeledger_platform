@echo off
echo ============================================
echo   CodeLedger - Production Build
echo   Creates a standalone desktop .exe installer
echo ============================================
echo.

REM Set project root
set PROJECT_ROOT=%~dp0
cd /d "%PROJECT_ROOT%"

REM ---- Step 1: Build backend with PyInstaller ----
echo [1/4] Building Python backend...
cd backend

REM Activate virtual environment
if exist venv\Scripts\activate.bat (
    call venv\Scripts\activate.bat
) else (
    echo [ERROR] Virtual environment not found. Run setup.bat first.
    pause
    exit /b 1
)

REM Install PyInstaller if not present
pip show pyinstaller >nul 2>&1
if errorlevel 1 (
    echo Installing PyInstaller...
    pip install pyinstaller -q
)

REM Build backend.exe using the spec file
echo Building backend.exe (this may take a minute)...
pyinstaller backend.spec --clean --noconfirm -y
if errorlevel 1 (
    echo [ERROR] PyInstaller build failed!
    pause
    exit /b 1
)

REM Move built backend to project root for electron-builder
echo Copying backend build output...
cd /d "%PROJECT_ROOT%"
if exist backend-dist rmdir /s /q backend-dist
mkdir backend-dist
xcopy /s /e /y backend\dist\backend\* backend-dist\backend\ >nul

REM Copy .env file if exists
if exist backend\.env (
    copy /y backend\.env backend-dist\backend\.env >nul
)

echo Backend build complete!
echo.

REM ---- Step 2: Build frontend with Vite ----
echo [2/4] Building React frontend...
cd frontend
call npm run build
if errorlevel 1 (
    echo [ERROR] Vite build failed!
    pause
    exit /b 1
)
echo Frontend build complete!
echo.

REM ---- Step 3: Package with electron-builder ----
echo [3/4] Packaging Electron app...
call npx electron-builder --win --config
if errorlevel 1 (
    echo [ERROR] Electron-builder packaging failed!
    pause
    exit /b 1
)
echo Electron packaging complete!
echo.

REM ---- Step 4: Done ----
echo [4/4] Build complete!
echo.
cd /d "%PROJECT_ROOT%"
echo ============================================
echo   SUCCESS! Your installer is ready at:
echo   frontend\dist-electron\
echo ============================================
echo.
echo Look for "CodeLedger Setup *.exe" in that folder.
echo.
pause
