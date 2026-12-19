@echo off
setlocal
cd /d "%~dp0"
node local\open.mjs
if errorlevel 1 pause
