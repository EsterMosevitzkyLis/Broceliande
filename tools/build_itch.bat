@echo off
rem Double-click to build the itch.io upload: dist\broceliande-itch-<GAME_VERSION>.zip, in release mode (H5).
cd /d "%~dp0"
py -3 --version >nul 2>nul
if %errorlevel%==0 (
  py -3 build_itch.py
) else (
  python build_itch.py
)
echo.
pause
