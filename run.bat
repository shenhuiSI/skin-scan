@echo off
cd /d "%~dp0frontend"
if not exist node_modules call npm install
call npm run build
cd /d "%~dp0"
D:\Python312\python.exe -m uvicorn app.main:app --reload --app-dir backend --port 8787 --host 127.0.0.1
