@echo off
echo ===================================================
echo Starting RAGbot FastAPI Server...
echo ===================================================
echo.
REM Activate the virtual environment
call .venv\Scripts\activate

REM Run the FastAPI server with reload enabled for development
python -m uvicorn main:app --host 127.0.0.1 --port 8000 --reload

echo.
echo Server stopped.
pause
