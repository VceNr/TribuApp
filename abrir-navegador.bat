@echo off
rem Abre TribuApp en Chrome; si Chrome no esta instalado, usa el navegador predeterminado.
set "CHROME=C:\Program Files\Google\Chrome\Application\chrome.exe"
if not exist "%CHROME%" set "CHROME=C:\Program Files (x86)\Google\Chrome\Application\chrome.exe"
if exist "%CHROME%" (
  start "" "%CHROME%" http://localhost:5173
) else (
  start "" http://localhost:5173
)
