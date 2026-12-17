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

## 3. Opciones de almacenamiento fuera del equipo (decisión del propietario)

No se envió ninguna copia a servicios externos sin autorización. Antes de abrir la ventana pública o autorizar tokens reales (`F10.2B.3`), el propietario deberá elegir destino externo para las copias generadas por `.\scripts\commercial-backup.ps1 -Action Backup -DestinationPath <ruta>`:

1. **Unidad externa cifrada (USB / SSD externo BitLocker):** copia local inmediata desconectada físicamente tras verificar hash SHA-256.
2. **Almacenamiento remoto en nube cifrada del propietario (p. ej. S3/Backblaze B2 o nube privada con cifrado del cliente):** conservar el `.box` cifrado sin subir jamás la clave de 43 caracteres al mismo proveedor.
3. **Segundo equipo o repositorio privado cifrado independiente:** destinado únicamente a copias binarias cifradas (nunca dentro del repositorio Git del código fuente).

> **Alcance honesto:** las pruebas ejecutadas acreditan cifrado, detección de corrupción/clave errónea y reconstrucción entre volúmenes Docker independientes en el host Windows. **No acreditan** todavía recuperación ante siniestro físico del host hasta que el propietario realice una copia en el medio externo seleccionado.
