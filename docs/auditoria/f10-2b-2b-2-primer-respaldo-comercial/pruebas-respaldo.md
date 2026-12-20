# Pruebas sintéticas de respaldo, validación negativa y recuperación

Todas las pruebas se ejecutaron en **Windows PowerShell 5.1 (`powershell.exe`)** después del último cambio funcional sobre el proyecto sintético **`lumb2aprivate`** (nunca sobre `lumaescommercial`) y sobre una instancia efímera independiente **`b2b2rec`** con `client_deferred=true` que fue eliminada tras capturar su salud mTLS.

## Matriz de pruebas y resultados observados

| Escenario exigido | Ejecución real (`powershell.exe` 5.1) | Resultado efectivo observado |
|---|---|---|
| **Generación de clave independiente** | `commercial-backup.ps1 -Action GenerateKey` (x2) | `TEST_GENERATE_KEY_DISTINCT_43_OK` (exactamente `43` caracteres base64url, distintas entre sí) |
| **Bloqueo de rutas dentro del repositorio y relativas** | `-DestinationPath` apuntando dentro de repo, raíz de repo, relativa `..\`, y hermano `D:\Desarrollo\LumaesManager-Sibling-Test\...` | `TEST_PATH_BOUNDARY_AND_SIBLING_OK` (repo y relativas rechazadas; ruta hermana absoluta aceptada) |
| **Ruta o unidad inexistente** | `Verify` / `Backup` hacia unidad `Z:\inexistente\...` | `TEST_MISSING_DRIVE_REJECTED_OK` y `TEST_VERIFY_MISSING_FILE_REJECTED_OK` |
| **Destino sin permisos (ACL solo lectura NTFS)** | Directorio temporal con regla `Deny Write` antes de pedir clave | `TEST_ACL_READONLY_DEST_REJECTED_OK` (`Test-WritableDestination` rechaza antes de leer clave; `.lumaes-write-probe-*` limpio) |
| **Ruta con espacios en el nombre** | `Backup` y `Verify` sobre carpeta `Respaldo Espacios Test\con espacio.box` en `lumb2aprivate` | `SYNTHETIC_VERIFY_OUTPUT=restored restore_35265cfd55d2ec15 0 748 format=2 schema=37Uij2VTEub9 mode=PREPARACION gen=2 deferred=false`, `TEST_SPACE_PATH_BACKUP_OK size=352197` |
| **Verificación de clave correcta y limpieza de BD temporal** | Comparación antes/después en `lumb2aprivate-postgres-1` (`SELECT datname`) | `TEST_ZERO_ORPHAN_TEMP_DB_AFTER_VERIFY_OK (dropped=restore_35265cfd55d2ec15, pre_existing=5)` |
| **Prevención de sobrescritura** | Segundo `Backup` sobre ruta existente del `.box` previo | `TEST_NO_OVERWRITE_AND_HASH_UNCHANGED_OK` (rechazado por `FileMode::CreateNew`, SHA-256 intacto) |
| **Rechazo por clave incorrecta** | `Verify` con distinta clave base64url de `43` chars | `TEST_NEGATIVE_OK=wrong_key` |
| **Rechazo por respaldo manipulado** | Alteración de `1` carácter en el payload base64url del `.box` | `TEST_NEGATIVE_OK=tampered_box` |
| **Rechazo por respaldo incompleto/truncado** | Truncado del archivo `.box` | `TEST_NEGATIVE_OK=truncated_box` |
| **Interrupción / fallo Docker durante respaldo** | `Backup` apuntando a proyecto inexistente o falla antes de crear `.box` | `TEST_DOCKER_FAILURE_NO_PARTIAL_FILE_OK` (cero archivo residual en disco) |
| **Espacio insuficiente (ensayo controlado sin llenar discos reales)** | Validación aritmética controlada con `DriveInfo.AvailableFreeSpace` frente al umbral `bytes.Length + 65536` simulando demanda superior al espacio libre real | `TEST_CONTROLLED_SPACE_CHECK_OK` |
| **Helper `check-tunnel` sin `sh -c`** | `commercial-control.ps1 -Action TunnelUp` sobre volumen `tunnelkey` vacío de `b2b2rec` | `TEST_CHECK_TUNNEL_NEGATIVE_OK` |
| **Recuperación completa con `Client Secret` diferido (`-DeferClient`)** | `provision.cjs` sintético con `lab:false, deferClient:true` (`app=1932960715884204`) -> `Backup` -> destrucción total de `Postgres`/volúmenes -> `Rehydrate -DeferClient` -> arranque de `b2b2rec` (`api`, `receiver`, `web`, `proxy`) | `DEFERRED_SOURCE_VERIFY=... deferred=true`, `DEFERRED_REHYDRATE_OUT=rehydrated quarantine 0 1 format=2 schema=37Uij2VTEub9 mode=PREPARACION gen=1 deferred=true`, **`DEFERRED_RECOVERY_FULL_OK identity_match=true state=1|true|DESHABILITADO`** |
| **13 controles POSIX en tmpfs** | `node /verify/verify-provision.test.cjs` en `--tmpfs` con `SYNTHETIC_POSIX=1` | `13/13 PASS` (`repeat`, `no replacement`, `mode`, `uid`, `gid`, `missing`, `extra`, `link`, `empty`, `identity and keys unchanged`, `deferred`, `different db credential`, `marker`) |

**Nota**: No quedaron secretos ni archivos `.box` sintéticos persistidos en el repositorio (`D:\Desarrollo\LumaesManager`); todos los temporales de prueba en `%TEMP%` y contenedores efímeros `b2b2rec` fueron limpiados tras verificar sus aserciones.
