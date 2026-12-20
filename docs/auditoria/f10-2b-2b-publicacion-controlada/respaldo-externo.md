# F10.2B.2B · Respaldo cifrado externo y recuperación verificada

Procedimiento de respaldo y verificación implementado en [commercial-backup.ps1](file:///D:/Desarrollo/LumaesManager/scripts/commercial-backup.ps1) sobre [admin.cjs](file:///D:/Desarrollo/LumaesManager/infrastructure/commercial/admin.cjs) y [provision.cjs](file:///D:/Desarrollo/LumaesManager/infrastructure/commercial/provision.cjs) (`formato 2`), ensayado únicamente con datos sintéticos.

## 1. Inventario de qué se respalda vs. qué se custodia por separado

| Artefacto | Incluido en `.box` AES-256-GCM | Destino / Custodia |
|---|---|---|
| Tablas PostgreSQL (`installation`, `flows`, `notices`, `journal`, `permissions`, `panel_sessions`, `api_audit`) | **Sí** | Cifrado dentro del archivo `.box` fuera del repositorio |
| Anillo `vault_keys` + clave `pkce` + metadatos `config` (`id`, `app`, `seller`, `marker`, `vault_kid`) | **Sí** | Requeridos juntos por AAD para descifrar tokens `held` futuros |
| Clave de recuperación de `32 B` (`43` chars base64url) | **No (separada)** | Generable con `-Action GenerateKey`; custodiada en gestor de contraseñas o bóveda física **distinta** del archivo `.box` |
| Contraseña `OWNER`, `Client Secret` ML y `tunnel.json` Cloudflare | **No** | Reintroducidos por el propietario vía consola privada durante `Rehydrate` o `InstallTunnelJson` |
| Contraseñas internas SQL/Redis y certs mTLS entre contenedores | **No (reprovisionables)** | `provision.cjs restore` regenera material CSPRNG limpio automáticamente |

## 2. Protecciones de escritura en Windows y verificaciones ejecutadas

- `commercial-backup.ps1` rechaza cualquier ruta dentro de `D:\Desarrollo\LumaesManager`, exige clave de `43` caracteres por `Read-Host -AsSecureString` sin eco, escribe el archivo con `FileMode.CreateNew` (**prohibido sobrescribir copias previas**) y ejecuta inmediatamente `migrate verify` contra una base temporal antes de dar por válido el respaldo.
- **Pruebas comprobadas en `lumb2aprivate` (con `748` avisos):**
  - Exportación `v1.` + verificación positiva → `BACKUP_VERIFY_OK=restored restore_a5c7100e9c91d94f 0 748`.
  - Pruebas negativas rechazadas (`exit != 0`): clave incorrecta (`wrong_key`), clave vacía (`empty_key`), ciphertext truncado (`tampered_box`).
- **Recuperación integral desde volúmenes vacíos (`run_browser_audit.ps1`):** `provision.cjs restore` + `migrate` + `guard` + `rehydrate` sobre `8` volúmenes nuevos vacíos restaurando `61` avisos, `10` auditorías `api_audit` y `8` flujos en estado seguro `STOP` (`stopped=t, mode='DESHABILITADO'`), con todos los healthchecks mTLS en pie (`FULL_REHYDRATE_RECOVERY_AND_HEALTH_OK`).

## 3. Respaldo real ejecutado y verificado por el propietario (`F10.2B.2B.2`)

- **Archivo generado mediante `scripts/respaldar-lumaes-comercial.bat` (`commercial-backup-wizard.ps1`):** `D:\RespaldosLumaes\lumaescommercial-prep-20261217-155000.box` (`1595` bytes).
- **Destino externo verificado:** replicado en `G:\Mi unidad\RespaldosLumaes\lumaescommercial-prep-20261217-155000.box` (`1595` bytes); se verificó la eliminación definitiva del archivo de clave fuera de la carpeta de Drive, de la Papelera de Windows y de la Papelera de Google Drive, manteniendo custodia separada en poder del propietario.

> **Alcance honesto:** el respaldo inicial cifrado de `lumaescommercial` ya existe en almacenamiento remoto externo al host; deberá generarse un nuevo `.box` externo cuando se añada `Client Secret` / tokens en `F10.2B.3` o antes de migrar al futuro VPS.
