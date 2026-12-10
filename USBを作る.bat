@echo off
chcp 65001 >nul
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 (
    echo Node.js が見つかりません。https://nodejs.org/ からインストールしてください。
    pause
    exit /b
)
if not exist "node_modules\electron\dist\electron.exe" (
    echo 準備しています（npm install）…
    call npm install
)
node tools\make_usb.js %*
pause
