@echo off
cd /d "%~dp0"
tools\cloudflared.exe tunnel --url http://127.0.0.1:31880 --protocol http2 --no-autoupdate --logfile logs\tunnel.log
pause
