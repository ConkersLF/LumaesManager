# H-04 (Parte 1) — Recuperación segura de diagnósticos en `scope-review.cjs`

## Archivo modificado

- [`infrastructure/commercial/scope-review.cjs`](../../../../infrastructure/commercial/scope-review.cjs) (`SHA-256`: `430D64306A25A3D6D389A063A0259B6B562180DCA873271BBE4870EC45F1A823`, cambio `+136/-10` líneas).

## Problema acreditado antes de la remediación

Cuando existía un rechazo válido previo seguido por un nuevo flujo rechazado antes de obtener el string `scope` (`flows.scope IS NULL`, por ejemplo tras un error de formato previo o rechazo temprano), la consulta anterior enfocada únicamente en el último `rejected` ocultaba el diagnóstico cifrado válido previo o devolvía una salida ambigua sin distinguir entre ausencia real, caducidad, corrupción criptográfica u otra generación.

## Diseño implementado

`scope-review.cjs` expone la función pura testeable `selectAndOpenDiagnostic` y soporte CLI con argumento opcional `--state <state>`:

1. **Conservación estricta de puertas de acceso:**
   - Exige instalación coincidente (`installation_mismatch` si falta o discrepa).
   - Exige modo `PREPARACION` (`mode_blocked` en cualquier otro modo, incluido `AUTORIZACION_PUNTUAL` o `DESHABILITADO`).
   - Exige `stopped === false` (`stop_active` en caso contrario).
   - Solo lectura local por CLI: [`server.cjs`](../../../../infrastructure/commercial/server.cjs) **no** importa ni expone `scope-review.cjs` por HTTP.
2. **Selección y respaldo transparente entre rechazos de la misma generación:**
   - Conserva visibilidad sobre `latestRejection` (`statePrefix`, `reason`, `hasScope`).
   - Si `latestRejection` tiene `scope === null`, selecciona el rechazo previo más reciente de la **misma generación** con `scope` presente (`selectedRejection`), activando `fallbackFromEarlierRejection: true` para no ocultar nunca que ocurrió un rechazo posterior.
3. **Fallo cerrado ante corrupción (`diagnostic_corrupt`):**
   - Si el sobre `scope` del rechazo seleccionado falla verificación GCM/AAD/estructura (tampering), devuelve `ok: false, status: 'diagnostic_corrupt'` y **no** salta silenciosamente hacia un registro más antiguo.
4. **Distinción explícita de estados:**
   - `diagnostic_absent`: no hay diagnóstico disponible en la generación activa (y nunca selecciona automáticamente registros de otra generación).
   - `diagnostic_other_generation`: cuando se solicita explícitamente `--state` / `explicitState` perteneciente a otra generación distinta de `installation.generation`.
   - `diagnostic_expired`: cuando vence la ventana SQL de 7 días (`within_window === false`) o el campo autenticado `until` dentro del sobre descifrado (`review()` lanza `'expired'`).

## Evidencia verificada

- **Pruebas unitarias:** [`apps/api/test/oauth-granular-audit-3c.test.ts`](../../../../apps/api/test/oauth-granular-audit-3c.test.ts#L426-L515) cubre recuperación desde `scope=NULL` posterior, informe de `latestRejection` + `selectedRejection`, fallo cerrado ante sobre corrupto, caducidad SQL y TTL, aislamiento generacional (`diagnostic_absent` vs `diagnostic_other_generation`), `mode_blocked`, `stop_active`, `installation_mismatch` y ausencia de referencia en `server.cjs`.
- **Prueba integral en sandbox Docker (`lumaremed3c`):** ejecutado CLI real contra PostgreSQL aislado verificando selección con respaldo desde `scope=NULL` (`PRE_SYNC_OK`) y bloqueo posterior tras `Rehydrate` cuando `DESHABILITADO` y `stopped=true` están activos (`SCOPE_REVIEW_AFTER_REHYDRATE_EXIT=1`).
