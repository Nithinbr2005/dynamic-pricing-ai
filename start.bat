@echo off
setlocal
set "ROOT=%~dp0"
if exist "%ROOT%.venv\Scripts\python.exe" (
  set "PYTHON=%ROOT%.venv\Scripts\python.exe"
) else if exist "%ROOT%venv\Scripts\python.exe" (
  set "PYTHON=%ROOT%venv\Scripts\python.exe"
) else (
  set "PYTHON=python"
)

"%PYTHON%" -c "import fastapi, uvicorn, pandas, numpy, joblib, sklearn, xgboost" >nul 2>nul
if errorlevel 1 (
  echo Backend dependencies are missing from the selected Python environment.
  echo Run: "%PYTHON%" -m pip install -r "%ROOT%backend\requirements.txt"
  pause
  exit /b 1
)

if not exist "%ROOT%frontend\node_modules" (
  echo Frontend dependencies are missing. Run: cd frontend ^&^& npm install
  pause
  exit /b 1
)

set "PYTHONPATH=%ROOT%backend"
start "Dynamic Pricing AI API" cmd /k ""%PYTHON%" -m uvicorn app.main:app --app-dir "%ROOT%backend" --host 127.0.0.1 --port 8000"
start "Dynamic Pricing AI Frontend" cmd /k "cd /d ""%ROOT%frontend"" && npm run dev"
echo.
echo API:      http://127.0.0.1:8000
echo API docs: http://127.0.0.1:8000/docs
echo Website:  http://localhost:5173
endlocal
