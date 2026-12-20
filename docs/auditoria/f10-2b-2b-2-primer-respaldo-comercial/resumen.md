# Resumen ejecutivo — F10.2B.2B.2 (Primer respaldo comercial cifrado)

**Estado general**: **CONCLUIDA (primer respaldo real `.box` generado, verificado, copiado a Google Drive `G:\Mi unidad\RespaldosLumaes\` y confirmado sin `KeyLumaesManager.txt` ni en carpeta ni en Papelera; adicionalmente Paso 4 de `F10.2B.2B` queda arriba cerrado en `PREPARACION`).**  
**Proyecto**: `D:\Desarrollo\LumaesManager` (`lumaescommercial`)  
**Checkpoint conservado**: `checkpoint-f10-2b-prepublicacion-comercial` (`d663dafeca42dd5b4b6214a7779bf5c6a30de5d3`)  
**Modo vigente de `lumaescommercial`**: `PREPARACION`, `stopped=false`, `generation=1`, `CLIENT_DEFERRED`, `ZERO_ACTIVITY`, `6/6` servicios `--profile prepare` `healthy` y `0` puertos publicados.

## Motivo del cierre efectivo de F10.2B.2B.2

El propietario ejecutó privadamente `scripts/respaldar-lumaes-comercial.bat`, exportando y verificando `lumaescommercial-prep-20261217-155000.box` (`1595` bytes), replicándolo fuera del host hacia `G:\Mi unidad\RespaldosLumaes\lumaescommercial-prep-20261217-155000.box` (`1595` bytes) y confirmando la eliminación definitiva de `KeyLumaesManager.txt` tanto en Drive como en la Papelera (custodia separada cumplida). Se desbloquea así el avance ordenado hacia el Paso 5 de `F10.2B.2B` (Cloudflare Access + WAF + `TunnelUp`).

## Qué se comprobó y completó en esta actividad

1. **Verificación no destructiva de `lumaescommercial` y continuidad tras F10.2B.2B.1**:
   - Se ejecutó `scripts/commercial-provision.ps1 -Action VerifyProvision` sobre `lumaescommercial` antes y después de cada cambio en el código, confirmando en ambos casos: `POSIX_OK OWNER_MATERIAL_OK BINDING_OK TLS_OK VAULT_OK / READ_ONLY_OK SCHEMA_GUARD_OK ROLES_OK PREPARACION STOP=false GENERATION=1 CLIENT_DEFERRED ZERO_ACTIVITY`.
   - Permanece activo únicamente `lumaescommercial-postgres-1` (`healthy`, puerto interno `5432/tcp` sin publicación al host) junto con los `27` contenedores preexistentes del propietario (`ACTIVE_CONTAINERS=28`).
2. **Corrección de defectos reales detectados en Windows PowerShell 5.1 y recuperación**:
   - **BOM UTF-8 en pipe stdin hacia Docker**: PowerShell 5.1 inyecta `\uFEFF` (`ef bb bf`) en el flujo enviado por pipe a `docker compose run -T`. Se agregó saneamiento de BOM inicial (`replace(/^\uFEFF/, '')`) en `readStdinJson()` dentro de `infrastructure/commercial/admin.cjs` y `provision.cjs`.
   - **Fuga de bases temporales `restore_*` en `verify`**: `admin.cjs` creaba `restore_<16hex>` sin eliminarlas al terminar; se añadió `DROP DATABASE IF EXISTS` en bloque `finally` (`createdTempDb`), manteniendo intactas `5` bases históricas previas detectadas en `lumb2aprivate`.
   - **Manifiesto versionado y trazabilidad saneada**: `backup` ahora embebe `manifest` (`format: 2`, `backup_version: 2`, `schema_checksum`, `client_deferred`, `mode`, `generation`, `stopped`, `app`, `lab`, `tables`) dentro de la envolvente AES-256-GCM y lo reporta de forma saneada en `verify`/`rehydrate`.
   - **Robustez en `scripts/commercial-backup.ps1`**: se corrigió la comparación de ruta del repositorio para permitir directorios hermanos externos manteniendo bloqueo absoluto sobre rutas internas y relativas (`IsPathRooted`), se añadió preflight de escritura `Test-WritableDestination` antes de pedir la clave, unión `@($boxRaw) -join ''`, verificación previa de espacio libre y borrado automático solo de un archivo `.box` recién creado si falla la escritura (`$createdFile`).
   - **Robustez en `scripts/commercial-control.ps1` y `commercial-provision.ps1`**: manejo seguro de `$ErrorActionPreference = 'Continue'` en comandos `2>$null` no fatales y sustitución de `--entrypoint sh -c` por el subcomando nativo `provision.cjs check-tunnel`.
   - **Compatibilidad Vitest frente a la sonda `--tmpfs` (`verify-provision.test.cjs`)**: exclusión explícita en `package.json` y `scripts/frontend-testing.ps1` sin tocar `infrastructure/commercial/Dockerfile` ni escribir archivos de configuración en `/workspace` (`USER node`).
3. **Regresión completa posterior al último cambio**:
   - Reconstrucción limpia de `lumaescommercial:2a`.
   - Suite sintética completa en `powershell.exe` 5.1: `GenerateKey`, rutas con espacios, ACL de solo lectura rechazada, pruebas negativas (`wrong_key`, `tampered_box`, `truncated_box`, ruta inexistente, sin sobrescritura), limpieza sin bases huérfanas y recuperación completa desde cero con `client_deferred=true` (`b2b2rec`).
   - `13/13` controles POSIX en `--tmpfs` (`verify-provision.test.cjs`).
   - Regresión `lumaaudit141` completa: `compile`, `migrations` (`18/18`), `typecheck`, `lint`, `42/42` archivos Vitest (`771/771` pruebas) y `79/79` escenarios históricos.

## Motivo del estado parcial

El inventario no destructivo de unidades (`Get-Disk`, `Get-Volume`) confirmó únicamente dos discos fijos internos (`C:` NVMe con `211.9 GB` libres y `D:` SATA con `892.1 GB` libres) y **ningún dispositivo USB o almacenamiento externo conectado**. Conforme a la especificación, el respaldo comercial definitivo requiere que el propietario conecte o autorice un destino físicamente independiente e introduzca personalmente la clave de recuperación en consola privada.
