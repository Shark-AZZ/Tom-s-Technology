@echo off
cd /d "%~dp0"
node --env-file=runtime.env server/index.js
pause
