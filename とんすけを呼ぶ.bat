@echo off
cd /d "%~dp0"
if not exist "node_modules\electron\dist\electron.exe" (
    echo tonsuke: electron not found. run "npm install" in this folder.
    pause
    exit /b
)
start "" "node_modules\electron\dist\electron.exe" .
