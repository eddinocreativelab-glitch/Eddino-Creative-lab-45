@echo off
REM Eddino Creative Lab - updates the pages, blog list and sitemap (see README.txt)
cd /d "%~dp0"
python --version >nul 2>&1
if %errorlevel%==0 (
  python tools\build.py
  goto end
)
py --version >nul 2>&1
if %errorlevel%==0 (
  py tools\build.py
  goto end
)
echo.
echo  Python is not installed on this computer.
echo  Get it free from https://www.python.org/downloads/
echo  and tick "Add python.exe to PATH" during the install.
:end
echo.
pause
