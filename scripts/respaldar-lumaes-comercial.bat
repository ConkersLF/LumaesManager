@echo off
setlocal EnableExtensions DisableDelayedExpansion
chcp 65001 >nul
pushd "%~dp0.." || goto fail
"%SystemRoot%\System32\WindowsPowerShell\v1.0\powershell.exe" -NoLogo -NoProfile -ExecutionPolicy Bypass -File "%~dp0commercial-backup-wizard.ps1" %*
set "rc=%errorlevel%"
popd
if "%rc%"=="0" (
  if "%~1"=="" pause
  exit /b 0
)
:fail
echo No se completo el respaldo comercial. Revisa los mensajes anteriores.
if "%~1"=="" pause
exit /b 1
