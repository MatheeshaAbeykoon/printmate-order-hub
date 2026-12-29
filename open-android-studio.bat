@echo off
title PrintMate Hub — Android Studio + Backend + Metro Launcher
set "ANDROID_HOME=%LOCALAPPDATA%\Android\Sdk"
set "ANDROID_SDK_ROOT=%LOCALAPPDATA%\Android\Sdk"
set "PATH=%ANDROID_HOME%\platform-tools;%ANDROID_HOME%\emulator;%PATH%"

echo ========================================================
echo  1. Launching Android Studio on mobile\android Gradle project...
echo ========================================================
if exist "C:\Program Files\Android\Android Studio\bin\studio64.exe" (
  start "" "C:\Program Files\Android\Android Studio\bin\studio64.exe" "%~dp0mobile\android"
) else (
  echo Please open this exact folder in Android Studio: %~dp0mobile\android
)

echo ========================================================
echo  2. Starting PrintMate Backend (:4000) and Expo Metro (:8081)...
echo     Keep this window open while clicking Run (Play) in Android Studio!
echo ========================================================
cd /d "%~dp0"
call npm run dev:mobile
