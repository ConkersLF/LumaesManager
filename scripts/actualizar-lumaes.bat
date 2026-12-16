@echo off
setlocal EnableExtensions DisableDelayedExpansion
chcp 65001 >nul
pushd "%~dp0.." || goto fail
set "mode=menu"
if /i "%~1"=="--f12-start" set "mode=f12start"
if /i "%~1"=="--f12-check" set "mode=f12check"
if /i "%~1"=="--f12-stop" set "mode=f12stop"
if /i "%~1"=="--f12-update" set "mode=f12update"
if /i "%~1"=="--verify" set "mode=verify"
if /i "%~1"=="--update" set "mode=update"
if /i "%~1"=="--status" set "mode=status"
if /i "%~1"=="--stop" set "mode=stop"
if /i "%~1"=="--start" set "mode=start"
"%SystemRoot%\System32\WindowsPowerShell\v1.0\powershell.exe" -NoLogo -NoProfile -ExecutionPolicy RemoteSigned -File "%~dp0lumaes-local.ps1" -Mode %mode%
set "rc=%errorlevel%"
popd
if "%rc%"=="0" exit /b 0
:fail
echo No se completo la operacion. Consulta docs\GUIA-ARRANQUE-LOCAL.md.
if "%~1"=="" pause
exit /b 1
