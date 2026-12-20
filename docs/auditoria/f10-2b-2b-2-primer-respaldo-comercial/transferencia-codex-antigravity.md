# Transferencia técnica Codex -> Antigravity y conservación del trabajo previo

## Línea base recibida

- **Último checkpoint en Git**: `checkpoint-f10-2b-prepublicacion-comercial` (`commit` `d663dafeca42dd5b4b6214a7779bf5c6a30de5d3`, etiqueta `620f732a91c0338deb475a4afd84eeb828dc64a8`, árbol `63a0f9552b0d13a8f459d89bc6a62f5c1dae65dd`).
- **Trabajo posterior de Codex (`F10.2B.2B.1`, sin commit adicional, conservado íntegramente)**:
  - `infrastructure/commercial/verify-provision.cjs`: verificador Node.js de solo lectura para permisos POSIX, propietario, contenido no vacío, marcadores criptográficos y estado comercial sin depender de `stat` entre shells.
  - `infrastructure/commercial/verify-provision.test.cjs`: sonda de `13` controles POSIX ejecutables únicamente sobre `--tmpfs` aislado con `SYNTHETIC_POSIX=1`.
  - `scripts/commercial-provision.ps1`: soporte de `-Action VerifyProvision` para validar volúmenes en modo `closed`, `client` o `tunnel` sin regenerar secretos.
  - `docs/auditoria/f10-2b-2b-1-correccion-aprovisionamiento-windows/`: `15` documentos de auditoría conservados intactos.
  - Actualizaciones en `CHANGELOG.md`, `docs/PROJECT_STATUS.md` y `docs/HANDOFF.md`.

## Inventario de modificaciones posteriores aplicadas en F10.2B.2B.2

Todas las modificaciones fueron aditivas o correctivas sobre hallazgos reproducibles, sin reiniciar la implementación ni sobrescribir resultados previos:

| Archivo | Motivo técnico en F10.2B.2B.2 | Conservación previa |
|---|---|---|
| `infrastructure/commercial/admin.cjs` | Eliminar BOM UTF-8 (`\uFEFF`) en stdin (`readStdinJson`), añadir `manifest` v2 cifrado, limpiar `restore_*` en `finally` (`DROP DATABASE IF EXISTS`) | Mantiene compatibilidad completa con `.box` v2 sin `manifest`, esquema/roles `F10.2B.2A`/`2A.1` y `guard_v2.sql` |
| `infrastructure/commercial/provision.cjs` | Eliminar BOM UTF-8 en stdin (`readStdinJson`) y agregar subcomando `check-tunnel` sin shell | Conserva intacto `provision`, `restore`, `set-client` y `set-tunnel` |
| `scripts/commercial-backup.ps1` | Corregir frontera de ruta repositorio vs hermano (`IsPathRooted`), añadir `Test-WritableDestination`, verificación de espacio libre, unión segura `@($boxRaw) -join ''` y rollback si falla el guardado del nuevo `.box` | Conserva firma CLI, `AsSecureString`, limpieza `ZeroFreeBSTR`, no sobrescritura y flujo `GenerateKey`/`Backup`/`Verify`/`Rehydrate` |
| `scripts/commercial-control.ps1` | Validar `-ProjectName`, tolerar `stderr` controlado en `2>$null` durante `EmergencyStop`, corregir `VerifyClosed` en PS 5.1 con `--format '{{json .}}'` y reemplazar `sh -c` en `TunnelUp` por `provision.cjs check-tunnel` | Conserva subcomandos, redes internas y protecciones de publicación cero |
| `scripts/respaldar-lumaes-comercial.bat` y `scripts/commercial-backup-wizard.ps1` | Asistente guiado compatible con PowerShell 5.1 y CMD sin guardar claves ni argumentos en disco (usa `VerifyProvision` en reposo o `VerifyClosed` cuando el perfil `prepare` ya está arriba) | Delega 100% la validación y custodia de memoria a `commercial-provision.ps1` y `commercial-backup.ps1` |
| `scripts/commercial-provision.ps1` | Preservar `-Action VerifyProvision` de Codex corrigiendo únicamente línea `55–57` (`$ErrorActionPreference = 'Continue'` con `2>$null` al inspeccionar volúmenes faltantes) | Conserva íntegros todos los controles `VerifyProvision`, `Provision`, `InstallTunnelJson` y `InstallClientSecret` |
| `package.json` y `scripts/frontend-testing.ps1` | Excluir explícitamente `infrastructure/commercial/verify-provision.test.cjs` de `vitest run` sin añadir archivos en `/workspace` (evita `EACCES` por `USER node`) | Mantiene las `42` suites Vitest (`771` pruebas) y los `79` escenarios históricos |
| `apps/api/test/commercial-environment.test.ts` | Nuevas aserciones de regresión para `Test-WritableDestination`, `IsPathRooted`, `check-tunnel`, ausencia de `sh -c`, `DROP DATABASE IF EXISTS`, `backup_version: 2` y `readStdinJson` | Conserva los `11` casos del archivo y las `771/771` pruebas base sin reducir aserciones |
| `CHANGELOG.md`, `docs/PROJECT_STATUS.md`, `docs/HANDOFF.md` | Registrar cierre parcial de `F10.2B.2B.2` | Conserva todas las entradas de `F01` a `F10.2B.2B.1` |

## Verificación de integridad de código legado y pruebas base

- **Migraciones Prisma**: `18/18` migraciones originales sin alterar (`Database schema is up to date!`).
- **Extensiones F13.1 y F13.2**: intactas y validadas en la regresión (`79/79` escenarios aprobados).
- **Instalación `lumaescommercial`**: jamás se ejecutó `Provision`, `rekey`, `stop` ni `InstallClientSecret` sobre sus volúmenes.
