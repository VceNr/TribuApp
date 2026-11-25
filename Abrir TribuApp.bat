@echo off
title TribuApp
cd /d "%~dp0"
set "PATH=C:\Program Files\nodejs;%PATH%"

rem Si TribuApp ya esta abierta, solo abre Chrome.
netstat -ano | findstr ":5173" | findstr "LISTENING" >nul
if not errorlevel 1 goto abrir

where npm >nul 2>nul
if errorlevel 1 (
  echo.
  echo   Falta instalar Node.js. Descargalo de https://nodejs.org ^(version LTS^),
  echo   instalalo y vuelve a abrir este archivo.
  echo.
  pause
  goto fin
)

rem Primera vez despues de descomprimir: instala las dependencias.
if not exist "node_modules" (
  echo.
  echo   Preparando TribuApp por primera vez. Puede tardar unos minutos...
  echo.
  call npm install
)

echo.
echo   Iniciando TribuApp...
echo   NO CIERRES ESTA VENTANA mientras uses la aplicacion.
echo   Para cerrar TribuApp, cierra esta ventana.
echo.
start "" /min cmd /c "timeout /t 5 >nul & call "%~dp0abrir-navegador.bat""
npm run dev
goto fin

:abrir
call "%~dp0abrir-navegador.bat"

:fin
