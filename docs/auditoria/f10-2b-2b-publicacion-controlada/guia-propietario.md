# F10.2B.2B · Guía paso a paso para el propietario (instalación y publicación controlada)

Esta guía contiene únicamente las acciones presenciales bajo control exclusivo del propietario en PowerShell y Cloudflare. **Mantener `ML_MODE=PREPARACION` y no tocar `rem.lumaes.store`, `Guacamole` ni `lumaf12local`.**

## Paso 1 · Preparar energía en Windows y checkpoint Git

```powershell
# Evitar suspensión automática tras 3 h mientras corran servicios en Alternativa A (opcional, recomendado)
powercfg /change standby-timeout-ac 0
powercfg /change hibernate-timeout-ac 0

# Revisar revisión reproducible (propuesta de checkpoint previo a publicación)
cd D:\Desarrollo\LumaesManager
git status --short
```

*(Crear commit/tag local según [revision-reproducible.md](file:///D:/Desarrollo/LumaesManager/docs/auditoria/f10-2b-2b-publicacion-controlada/revision-reproducible.md) cuando estés conforme con los cambios.)*

## Paso 2 · Aprovisionar `lumaescommercial` en privado (sin `Client Secret` todavía)

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File .\scripts\commercial-provision.ps1 -Action Provision
```
1. Ingresa tu **Seller ID** esperado de Mercado Libre México (solo dígitos).
2. Crea e ingresa dos veces tu contraseña **`OWNER`** exclusiva (mínimo `20` caracteres, sin reutilizar contraseñas de testing).
3. Cuando pregunte **`Diferir Client Secret de Mercado Libre hasta F10.2B.3? [S/n]`**, presiona `Enter` (`S`). El sistema inicializará PostgreSQL `quarantine`, roles SQL mínimos y exportará `proxy.crt` para el conector sin pedir aún secretos reales de OAuth.

## Paso 3 · Generar clave de recuperación y primer respaldo externo verificable

```powershell
# 1) Genera una clave nueva y guárdala en tu gestor de contraseñas (NUNCA junto al respaldo ni dentro del repo):
powershell -NoProfile -ExecutionPolicy Bypass -File .\scripts\commercial-backup.ps1 -Action GenerateKey

# 2) Toma y verifica automáticamente el primer respaldo fuera del repositorio (ej. unidad USB cifrada E:\RespaldosLumaes\):
powershell -NoProfile -ExecutionPolicy Bypass -File .\scripts\commercial-backup.ps1 -Action Backup -DestinationPath "E:\RespaldosLumaes\lumaes-inicial.box"
```

## Paso 4 · Arrancar en privado y comprobar superficie cerrada

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File .\scripts\commercial-control.ps1 -Action Up
powershell -NoProfile -ExecutionPolicy Bypass -File .\scripts\commercial-control.ps1 -Action VerifyClosed
```
Debe informar **0 puertos host publicados** y `ML_MODE=PREPARACION`.

## Paso 5 · Configurar Cloudflare Tunnel independiente `lumaes-commercial`, DNS, Access y WAF

1. **Crear túnel independiente nuevo en Cloudflare Zero Trust / `cloudflared` local:**
   - Autenticar `cloudflared tunnel login` en cuenta Cloudflare del propietario y ejecutar `cloudflared tunnel create lumaes-commercial` (anotar la ruta externa al archivo `<UUID>.json` generado).
   - **Importante:** usar archivo de credenciales `<UUID>.json` localmente administrado para que apliquen las reglas estrictas de rutas en [tunnel.yml](file:///D:/Desarrollo/LumaesManager/infrastructure/commercial/tunnel.yml).
2. **Importar credencial del túnel de solo lectura al volumen cerrado:**
   ```powershell
   powershell -NoProfile -ExecutionPolicy Bypass -File .\scripts\commercial-provision.ps1 -Action InstallTunnelJson -TunnelJsonPath "C:\Users\<TU_USUARIO>\.cloudflared\<UUID>.json"
   ```
3. **Configurar DNS en Cloudflare para `lumaes.store` (sin tocar `rem.lumaes.store`):**
   - `CNAME manager` → `<UUID>.cfargotunnel.com` (Proxy naranja activado).
   - `CNAME api` → `<UUID>.cfargotunnel.com` (Proxy naranja activado).
   - Mantener `demo` sin registro público o apuntado si luego quieres devolver explícitamente `404` desde `tunnel.yml`.
4. **Configurar Cloudflare Access, Caché y WAF (plan Free sin costos):**
   - Access Application Self-hosted en `manager.lumaes.store` con **MFA** y **Allow** restringido a correos de administradores autorizados.
   - Si alguna política general cubriera `api.lumaes.store`, añadir **Public Path Overrides / Bypass** para `/auth/mercadolibre/prepare`, `/auth/mercadolibre/callback` y `/webhooks/mercadolibre`.
   - **Cache Rules → Bypass Cache** en `manager.lumaes.store/*`, `api.lumaes.store/auth/*` y `api.lumaes.store/webhooks/*`.
   - **1 Rate Limiting Rule (plan Free, por IP `ip.src`)** sobre `POST api.lumaes.store/webhooks/mercadolibre` con umbral conservador anti-inundación.
5. **Autorizar ventana pública e iniciar el conector:**
   ```powershell
   powershell -NoProfile -ExecutionPolicy Bypass -File .\scripts\commercial-control.ps1 -Action TunnelUp
   ```
6. **Completar verificaciones externas (`PREPARACION`)** siguiendo [validacion-publica.md](file:///D:/Desarrollo/LumaesManager/docs/auditoria/f10-2b-2b-publicacion-controlada/validacion-publica.md) y [validacion-movil.md](file:///D:/Desarrollo/LumaesManager/docs/auditoria/f10-2b-2b-publicacion-controlada/validacion-movil.md).
7. En cualquier anomalía, ejecutar inmediatamente `.\scripts\commercial-control.ps1 -Action EmergencyStop`.
