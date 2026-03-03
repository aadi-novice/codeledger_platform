@echo off
echo Starting CodeLedger...
echo.

REM Start backend
start "CodeLedger Backend" cmd /k "cd backend && venv\Scripts\activate && python main.py"

REM Wait for backend to start
timeout /t 3 /nobreak >nul

REM Start frontend
start "CodeLedger Frontend" cmd /k "cd frontend && npm run electron:dev"

echo.
echo CodeLedger is starting...
echo - Backend: http://127.0.0.1:8000
echo - Frontend: http://localhost:5173
echo.
echo Close this window when done.
