@echo off
setlocal
title AI Trader Ranking Forex - local engine
cd /d "%~dp0"
set "REPO=Directorz911/ai-trader-ranking-forex"
set "DIR=%~dp0ai-trader-ranking-forex"

where node >nul 2>nul
if errorlevel 1 goto nonode
where git >nul 2>nul
if errorlevel 1 goto nogit

if exist "%DIR%\.git" goto update
echo [1/4] Downloading the project from GitHub...
git clone -q https://github.com/%REPO%.git "%DIR%"
if errorlevel 1 goto failclone
goto deps
:update
echo [1/4] Updating the project to the latest version...
git -C "%DIR%" pull -q --ff-only

:deps
cd /d "%DIR%"
if exist node_modules goto data
echo [2/4] Installing packages - first time only...
call npm install --no-audit --no-fund
if errorlevel 1 goto failnpm

:data
if exist data\.git goto auth
echo [3/4] Downloading the live competition data...
git clone -q --branch data --depth 1 https://github.com/%REPO%.git data
if errorlevel 1 goto failclone
git -C data config user.name "local-engine"
git -C data config user.email "local-engine@users.noreply.github.com"

:auth
echo [4/4] Checking GitHub permission - a GitHub sign-in window may open...
git -C data push --dry-run --force -q origin HEAD:data
if errorlevel 1 goto failauth

set "DATA_DIR=%DIR%\data"
set PUSH=1
set ENGINE_ID=local-%COMPUTERNAME%
set RUN_MINUTES=99999999
set GITHUB_REPOSITORY=%REPO%
echo.
echo Engine is running. Keep this window open. Close the window to stop.
echo It stays on standby while the GitHub engine is alive and takes over when GitHub stops.
echo.
:loop
node engine\run.js
echo Engine stopped. Restarting in 20 seconds...
timeout /t 20 /nobreak >nul
git -C "%DIR%" pull -q --ff-only
goto loop

:nonode
echo [X] Node.js was not found. Install Node.js version 20 or newer from nodejs.org, then run this file again.
goto end
:nogit
echo [X] Git was not found. Install Git for Windows from git-scm.com, then run this file again.
goto end
:failclone
echo [X] Could not download from GitHub. Check the internet connection and run this file again.
goto end
:failnpm
echo [X] npm install failed. See the message above.
goto end
:failauth
echo [X] This computer cannot push to the GitHub repository. Sign in with the Directorz911 account when Git asks, then run this file again.
:end
pause
