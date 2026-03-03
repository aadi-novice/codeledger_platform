@echo off
echo ========================================
echo   CodeLedger - Development Setup
echo ========================================
echo.

REM Check Python
python --version >nul 2>&1
if errorlevel 1 (
    echo [ERROR] Python not found. Please install Python 3.9+
    pause
    exit /b 1
)

REM Check Node.js
node --version >nul 2>&1
if errorlevel 1 (
    echo [ERROR] Node.js not found. Please install Node.js 18+
    pause
    exit /b 1
)

echo [1/5] Setting up Python virtual environment...
cd backend
if not exist venv (
    python -m venv venv
)
call venv\Scripts\activate.bat

echo [2/5] Installing Python dependencies...
pip install -r requirements.txt -q

echo [3/5] Creating .env file...
if not exist .env (
    copy .env.example .env
    echo Created .env file - edit with your GitHub OAuth credentials
)

cd ..

echo [4/5] Installing Node.js dependencies...
cd frontend
call npm install

cd ..

echo [5/5] Checking for questions database...
if not exist questions.db (
    echo Fetching questions from API...
    python fetch_questions.py
)

echo.
echo ========================================
echo   Setup Complete!
echo ========================================
echo.
echo To start development:
echo.
echo   1. Start backend:
echo      cd backend
echo      venv\Scripts\activate
echo      python main.py
echo.
echo   2. Start frontend (new terminal):
echo      cd frontend
echo      npm run electron:dev
echo.
echo ========================================
pause
