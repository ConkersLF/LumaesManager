# Revisión independiente del commit `49421b6` y avances posteriores de Codex

## 1. Línea de historial auditada desde `b5e29a8`

Se inspeccionaron `git log`, `git show --stat`, `git diff -w cd594a8 49421b6` y `git diff b5e29a8 cd594a8` en `D:\Desarrollo\LumaesManager`:

| Commit | Mensaje | Alcance real verificado |
|---|---|---|
| `cd594a8` | `docs: registra la recuperación comercial, el acceso al panel y el bloqueo OAuth` | Endurecimiento de `.gitignore` (11 líneas nuevas) y actualización operativa de `AGENTS.md`, `README.md`, `CHANGELOG.md`, `docs/PROJECT_STATUS.md`, `docs/HANDOFF.md`, `docs/ROADMAP.md`, `docs/ARCHITECTURE.md`, `docs/SECURITY.md`, `docs/TESTING.md`, `docs/TECH_STACK.md`, `docs/DEVELOPMENT.md`. Sin cambios de código de aplicación ni infraestructura comercial. |
| `49421b6` | `test(oauth): preparar F10.2B.3B.3C y validar regresión completa de 819 p` | `5` archivos modificados (`+1296/-1183` bruto; con `git diff -w`: únicamente `+113` líneas lógicas netas): `CHANGELOG.md` (+4), `docs/HANDOFF.md` (+4), `docs/PROJECT_STATUS.md` (+4), `docs/auditoria/f10-2b-3b-3b-contrato-oauth-granular/preparacion-3c.md` (+51) y `apps/api/test/commercial-environment.test.ts` (+50 lógicas). |

## 2. Qué cambió exactamente Codex en `49421b6`

1. **`apps/api/test/commercial-environment.test.ts`:** añadió el bloque `describe('F10.2B.3B.3C - preparación sintética sin autorización granular', ...)` con `8` casos (`1` prueba de diferenciación de dos cadenas de `375` caracteres con `summary` idéntico, `6` entradas `it.each` de rechazo completo y `1` prueba de exclusión de coincidencia parcial con `['alph']`).
   - **Anomalía de formato observada:** el archivo reporta `1233+ / 1183-` en `--numstat` aunque solo se añadieron `50` líneas de código lógico; se debe a conversión masiva de fin de línea (CRLF ↔ LF) sobre todo el archivo preexistente.
2. **`docs/auditoria/f10-2b-3b-3b-contrato-oauth-granular/preparacion-3c.md`:** creó el documento de matriz preliminar, comando reproducible, resumen de regresión y cuatro puntos de revisión interna del contrato.
3. **`CHANGELOG.md`, `docs/PROJECT_STATUS.md`, `docs/HANDOFF.md`:** añadió la cabecera `Preparación sintética de F10.2B.3B.3C · 2026-12-20` resumiendo las `819` pruebas y manteniendo explícitamente `NO-GO` de `3B` e indicación de revisión independiente pendiente.

## 3. Verificación de ausencia de cambios funcionales inadvertidos

- `git diff b5e29a8 49421b6 -- infrastructure/ packages/ apps/api/src/ apps/web/src/ apps/web/app/ apps/worker/` resultó vacío: **cero modificaciones funcionales** en código comercial (`scope-policy.cjs`, `scope-review.cjs`, `oauth.cjs`, `egress.cjs`, `guard_v3.sql`, `admin.cjs`, `server.cjs`), aplicación o migraciones Prisma (`18`).
- `Get-FileHash infrastructure\commercial\scope-policy.cjs` (`3FC53084EEFC8810F7DF0D734DC7808CBE377708BAFC31F8D5CE6F699655D639`) coincide byte a byte con el de la imagen desplegada en `lumaescommercial-api-1` y con la huella histórica documentada en `F10.2B.3B.3A`.

## 4. Defectos y contradicciones documentales detectados

1. **Alto (operativo documental) — Comando PowerShell corrupto en `preparacion-3c.md` (líneas 24-25):** el documento escribe `.` seguido de salto de línea y `ode_modules.bin itest.cmd ...` en lugar de `.\node_modules\.bin\vitest.cmd ...` (corrupción típica de secuencias `\n`, `\b`, `\v` sin escapar al generar texto). Cualquier operador que copie el bloque falla inmediatamente.
2. **Medio (reproducibilidad) — Omisión del requisito POSIX en Windows:** `preparacion-3c.md` presenta la ejecución en consola Windows independiente sin advertir que ejecutar el archivo completo `apps/api/test/commercial-environment.test.ts` directamente en Windows falla en `3/48` pruebas (`TypeError: process.getuid is not a function` en `common.cjs:14`), mientras que en Windows solo pasa la subselección filtrada con `-t` (`17 passed | 31 skipped`).
3. **Medio (consistencia interna) — Conteos divergentes `811` vs `819`:** `49421b6` añadió la cabecera superior con `819/819` en `PROJECT_STATUS.md`, `HANDOFF.md` y `CHANGELOG.md`, pero `docs/TESTING.md` (escrito en `cd594a8`) sigue reportando `44 archivos / 811 pruebas`, los párrafos inmediatamente inferiores de `PROJECT_STATUS.md`, `HANDOFF.md` y `CHANGELOG.md` conservan `811/811`, y `docs/ROADMAP.md` no registró `preparacion-3c.md`.
4. **Medio (calidad de suite) — Ruido de diff completo:** la conversión de saltos de línea de `commercial-environment.test.ts` dificulta auditar el cambio de `50` líneas sin `git diff -w`.
5. **Bajo (claridad en `SECURITY.md` vs custodia real):** `SECURITY.md` y `PROJECT_STATUS.md` mencionan las dos claves de recuperación en `C:` y "mantener credenciales del túnel separadas del respaldo"; el archivo `<tunnel-uuid>.json` del túnel reside actualmente en el mismo directorio `C:\Users\Conkers\.lumaes-custodia\` que las dos llaves de respaldo (separado de los `.box` en `D:`, pero sin copia externa fuera del disco `C:`).
