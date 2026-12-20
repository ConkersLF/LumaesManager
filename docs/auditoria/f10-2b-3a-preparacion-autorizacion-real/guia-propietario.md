# Guía del propietario para la futura primera autorización (`F10.2B.3B`)

> **NO ejecutar estos pasos durante `F10.2B.3A`.** Esta guía se utilizará únicamente cuando decidas iniciar y autorizar expresamente **`F10.2B.3B`**. Nunca compartas tu `Client Secret`, tu contraseña `OWNER` ni tu clave de respaldo por el chat.

## Paso 0 · Respaldo previo obligatorio

Antes de modificar `lumaescommercial`, verifica tu respaldo cifrado vigente en `G:\Mi unidad\RespaldosLumaes\` y el estado cerrado actual:

```powershell
Set-Location D:\Desarrollo\LumaesManager
powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\scripts\commercial-control.ps1 -Action VerifyClosed -ProjectName lumaescommercial
```

*(Nota previa para `AddEgress`: si existe un volumen vacío sin etiquetas `lumaescommercial_egresskey` creado durante inspección previa, el asistente o operador autorizado deberá verificar su estado vacío antes de enlazarlo con `AddEgress`.)*

## Paso 1 · Incorporar servicio `egress` y esquema `guard_v3` sin perder credenciales

```powershell
powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\scripts\commercial-provision.ps1 -Action AddEgress -ProjectName lumaescommercial
powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\scripts\commercial-control.ps1 -Action EgressUp -ProjectName lumaescommercial
```

- Este paso **no** ejecuta `Provision`, **no** modifica llaves ni respaldo y **no** reinicia `receiver` ni `postgres`.

## Paso 2 · Instalar personalmente tu `Client Secret` de Mercado Libre

```powershell
powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\scripts\commercial-provision.ps1 -Action InstallClientSecret -ProjectName lumaescommercial
```

- Pega el `Client Secret` de la aplicación `1932960715884204` en la consola interactiva (sin eco en pantalla).
- Luego recrea únicamente `api` para que lea `/run/secrets/client` sin interrumpir webhooks:

```powershell
docker compose -p lumaescommercial -f infrastructure/docker/compose.commercial.yaml -f infrastructure/docker/compose.commercial.windows.yaml -f infrastructure/docker/compose.commercial.egress.yaml -f infrastructure/docker/compose.commercial.egress.windows.yaml --profile prepare --profile egress up -d --no-deps --force-recreate --wait api
```

## Paso 3 · Abrir la ventana acotada `AUTORIZACION_PUNTUAL` (ej. 600 s)

```powershell
powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\scripts\commercial-control.ps1 -Action OpenAuthWindow -WindowTtlSec 600 -ProjectName lumaescommercial
```

## Paso 4 · Autorizar en el navegador

1. Abre `https://manager.lumaes.store/integracion/mercadolibre`, supera Cloudflare Access + TOTP e inicia sesión `OWNER`.
2. Confirma que aparece el botón **`Autorizar puntual`** y haz clic.
3. En Mercado Libre México autentica la cuenta del vendedor esperado y autoriza **Lumaes Manager** (`1932960715884204`).
4. Al regresar automáticamente a `https://manager.lumaes.store/integracion/mercadolibre/continue`, haz clic en **Continuar en Lumaes** y luego en **`Confirmar canje`**.
5. Verifica que el panel muestre **`Cuenta en cuarentena · Identidad validada`** con el Seller ID esperado.

## Paso 5 · Cerrar normalmente la ventana y generar respaldo post-OAuth

**No ejecutes `EmergencyStop`** salvo incidente de seguridad (pues `EmergencyStop` destruye tokens cifrados). Usa el cierre normal que conserva la custodia:

```powershell
powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\scripts\commercial-control.ps1 -Action CloseAuthWindow -ProjectName lumaescommercial
powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\scripts\commercial-backup-wizard.ps1
```

Guarda el nuevo archivo `.box` cifrado en `G:\Mi unidad\RespaldosLumaes\` manteniendo su clave en tu gestor de contraseñas aparte.
