# Verificación de respaldos (estado real vs ensayo sintético)

## 1. Estado del respaldo real de `lumaescommercial`

- **Respaldo comercial real creado y verificado**: el propietario ejecutó el asistente `scripts/respaldar-lumaes-comercial.bat` (`commercial-backup-wizard.ps1`), generando `D:\RespaldosLumaes\lumaescommercial-prep-20261217-155000.box` (`1595` bytes, `2026-12-17T21:50:50Z`) y copiándolo al destino externo `G:\Mi unidad\RespaldosLumaes\lumaescommercial-prep-20261217-155000.box` (`1595` bytes).
- **Custodia separada cumplida**: se comprobó posteriormente mediante listado sin lectura de contenidos que `G:\Mi unidad\RespaldosLumaes\` y `D:\RespaldosLumaes\` contienen únicamente el archivo `.box` (`KeyLumaesManager.txt` ausente también en la Papelera de reciclaje de Windows y confirmado eliminado definitivamente de la Papelera de Google Drive por el propietario).
- Ningún secreto, clave privada ni contenido de `.box` fue leído ni incluido en este informe ni en el ZIP.
- En cuanto el propietario ejecute `scripts/commercial-backup.ps1 -Action Backup` y posteriormente `-Action Verify`, el verificador validará de forma no destructiva:
  1. Existencia, formato ASCII `v1.<iv>.<body>.<tag>` y etiqueta GCM autenticada usando su clave privada.
  2. Existencia y estructura del `manifest` v2 (`format: 2`, `backup_version: 2`, `schema_checksum`, `client_deferred`, `app`, `lab`, `mode`, `generation`, `stopped`, `tables`).
  3. Coincidencia exacta de `installation.id` respecto a la instancia activa (`i.id === b.id` en el volumen `lumaescommercial_admin`).
  4. Validación cruzada de `marker == ringMarker(vault_keys, pkce, installation.id)`.
  5. Restauración real completa en una base temporal aislada `restore_<16hex>` en PostgreSQL con DDL, `notices`, `flows`, `permissions`, `journal`, `panel_sessions` y `api_audit`, comprobando apertura de cualquier token en cuarentena y eliminando automáticamente la base temporal mediante `DROP DATABASE IF EXISTS` al terminar.

## 2. Resultado de la verificación automática en los ensayos sintéticos de F10.2B.2B.2

Para validar el flujo exacto que ejecutará el propietario antes de exponer la instalación viva:

- **Ensayo `lumb2aprivate` (`Verify` con ruta con espacios)**:
  - Salida efectiva: `restored restore_35265cfd55d2ec15 0 748 format=2 schema=37Uij2VTEub9 mode=PREPARACION gen=2 deferred=false`
  - Tamaño del archivo verificado: `352197` bytes.
  - Limpieza posterior verificada: `DROP DATABASE IF EXISTS restore_35265cfd55d2ec15` confirmado (`pre_existing=5` bases históricas previas preservadas sin crecer).
- **Ensayo `b2b2rec` (`Client Secret` diferido, similar al estado actual de `lumaescommercial`)**:
  - Salida de verificación en origen: `restored restore_78b64b659140a04d 0 1 format=2 schema=37Uij2VTEub9 mode=PREPARACION gen=1 deferred=true`
  - Comprobación en destino tras destrucción total y `Rehydrate -DeferClient`: `rehydrated quarantine 0 1 format=2 schema=37Uij2VTEub9 mode=PREPARACION gen=1 deferred=true` y arranque sano mTLS de `api`, `receiver`, `web` y `proxy`.

## 3. Reglas de saneamiento

- Los reportes, capturas, comandos y el ZIP de auditoría jamás incluyen el archivo `.box`, las claves de `43` caracteres, contraseñas ni volcados SQL.
- Solo se registran tamaño en bytes, fecha UTC de archivo verificada localmente en consola del propietario, versión de formato (`format=2`), prefijo de checksum de esquema (`12` caracteres), estado (`mode`, `gen`, `deferred`) y resultado `Verificacion OK`.
