@echo off
rem Serve the prototype locally. Double-click this file.
cd /d "%~dp0"
echo Serving Mawid prototype at http://localhost:8080
echo Press Ctrl+C to stop.
start "" http://localhost:8080
python -m http.server 8080
if errorlevel 1 (
  echo.
  echo Python was not found. You can still open index.html directly in a browser.
  pause
)
