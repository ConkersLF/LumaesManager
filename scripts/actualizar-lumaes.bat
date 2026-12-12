@echo off
setlocal EnableExtensions
chcp 65001 >nul

:: Script de compilacion y arranque seguro para Lumaes Manager.
:: Opera exclusivamente sobre el proyecto Compose "-p lumaes-manager",
:: sin detener ni afectar guacamole u otros contenedores activos.

cd /d "%~dp0.." || goto :error

echo [1/4] Verificando acceso al demonio de Docker...
docker info >nul 2>&1
if errorlevel 1 (
  echo ERROR: No hay conexion con Docker. Verifica que el servicio este activo.
  goto :error
)

echo [2/4] Compilando imagen lumaes-manager-app (Next.js / API / Worker)...
docker compose --env-file .env -p lumaes-manager -f compose.yaml -f infrastructure/docker/compose.simulator.yaml build api
if errorlevel 1 goto :error

echo [3/4] Actualizando servicios de Lumaes Manager (conservando datos y otros contenedores)...
docker compose --env-file .env -p lumaes-manager -f compose.yaml -f infrastructure/docker/compose.simulator.yaml up -d --no-build --wait postgres redis api worker web localhost
if errorlevel 1 goto :error

echo [4/4] Ejecutando typecheck, lint y pruebas (vitest)...
docker compose --env-file .env -p lumaes-manager -f compose.yaml -f infrastructure/docker/compose.simulator.yaml exec -T api sh -c "pnpm typecheck && pnpm lint && pnpm test"
if errorlevel 1 goto :error

echo.
echo ============================================================
echo Lumaes Manager actualizado y validado correctamente.
echo Pedidos pendientes: http://127.0.0.1:3000/pedidos
echo Estado del sistema: http://127.0.0.1:3000/
echo Laboratorio:        http://127.0.0.1:3000/laboratorio
echo ============================================================

if /I "%~1"=="--verify" goto :end
start "" "http://127.0.0.1:3000/pedidos"
echo.
pause
goto :end

:error
echo.
echo ERROR: El proceso termino con fallos (codigo %errorlevel%). Revisa los mensajes anteriores.
if /I not "%~1"=="--verify" pause
exit /b 1

:end
exit /b 0
