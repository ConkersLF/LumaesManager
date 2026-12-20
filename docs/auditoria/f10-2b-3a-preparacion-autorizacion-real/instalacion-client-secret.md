# Incorporación segura del Client Secret (`InstallClientSecret`)

## 1. Mecanismo en PowerShell 5.1 y `provision.cjs`

El comando reservado para `F10.2B.3B` es:

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File .\scripts\commercial-provision.ps1 -Action InstallClientSecret
```

Propiedades comprobadas con secretos sintéticos en `b3asynth`:

1. **Lectura privada sin eco:** utiliza `Read-Host ... -AsSecureString`, convierte temporalmente mediante `SecureStringToBSTR` / `PtrToStringBSTR` en UTF-8 sin BOM, limpia la referencia en `finally` con `ZeroFreeBSTR` y `[GC]::Collect()`, y nunca pasa el secreto por argumentos CLI, variables de entorno ni logs.
2. **Validación estricta y no colisión:** `provision.cjs set-client` verifica que `api/config` tenga `version === 1`, `lab === false`, `client_deferred === true`, valida que el valor cumpla `^[!-~]+$` (ASCII imprimible sin espacios) y confirma con `validateRing(ring, pkce, [input.client])` que no colisione con llaves de bóveda ni `pkce`.
3. **Archivo exclusivo y permisos POSIX efectivos:** escribe `/keys/api/client` con bandera `{ flag: 'wx', mode: 0o400 }` y `chownSync(1000, 1000)`. Un segundo intento falla de inmediato (`EEXIST`) impidiendo sobrescrituras accidentales.
4. **Fallo seguro con instalación incompleta:** si `/keys/api/client` está ausente, `common.cjs loadSecrets('api')` **rechaza el arranque** en cualquier modo distinto de `PREPARACION` o `DESHABILITADO` (comprobado en `b3asynth` al lanzar `api` con `ML_MODE=AUTORIZACION_PUNTUAL` -> salida con error `'closed'`). Asimismo `OpenAuthWindow` ejecuta `provision.cjs check-client` y aborta antes de tocar PostgreSQL si falta `client`.

## 2. Recreación selectiva de `api` sin interrumpir `receiver`

`server.cjs` carga `loadSecrets('api')` en el arranque del proceso; por ello, una vez instalado `/keys/api/client` en `F10.2B.3B`, el contenedor `api` debe recrearse para leer el secreto desde `/run/secrets/client`:

- Comando sin impacto sobre el receptor:

```powershell
docker compose -p lumaescommercial -f infrastructure/docker/compose.commercial.yaml -f infrastructure/docker/compose.commercial.windows.yaml -f infrastructure/docker/compose.commercial.egress.yaml -f infrastructure/docker/compose.commercial.egress.windows.yaml --profile prepare --profile egress up -d --no-deps --force-recreate --wait api
```

- Comprobación empírica en `b3asynth`: durante la recreación forzada `--no-deps` de `api`, el ID y `StartedAt` de `b3asynth-receiver-1` permanecieron idénticos (`API_RECREATED_WITH_ZERO_RECEIVER_DOWNTIME_OK`), y `proxy -> receiver` continuó recibiendo notificaciones tras el reinicio de `api`.
- Durante `F10.2B.3A` **no se ejecutó `InstallClientSecret`** sobre `lumaescommercial` (`CLIENT_EXISTS=false`).
