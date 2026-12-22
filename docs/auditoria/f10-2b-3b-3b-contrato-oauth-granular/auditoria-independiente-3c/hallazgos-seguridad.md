# Hallazgos consolidados de seguridad y calidad (`F10.2B.3B.3C`)

Clasificación estricta por gravedad basada en inspección directa de código, documentación y ejecución de pruebas en ambiente de testing (`APP_ENV=testing`, `ML_MODE=disabled`).

## 1. Hallazgos Altos (ninguno bloqueante inmediato en `PREPARACION`, pero obligatorios antes de un futuro despliegue con inventario o remediación)

### H-01 · Operativo documental (`preparacion-3c.md`): comando reproducible corrupto en PowerShell
- **Evidencia:** `docs/auditoria/f10-2b-3b-3b-contrato-oauth-granular/preparacion-3c.md:24-25` contiene `.` seguido de salto de línea y `ode_modules.bin itest.cmd ...` (corrupción de `.\node_modules\.bin\vitest.cmd` por secuencias `\n`, `\b`, `\v` sin escapar), además de no advertir que el archivo completo `commercial-environment.test.ts` requiere POSIX (`process.getuid`) y falla en `3/48` pruebas directamente sobre Windows.
- **Impacto:** rompe la reproducibilidad documentada en PowerShell y puede inducir diagnósticos falsos.
- **Propuesta:** corregir el bloque en `preparacion-3c.md` documentando `.\node_modules\.bin\vitest.cmd` para el subconjunto filtrado con `-t` en Windows y ejecución completa dentro de `lumaaudit155` Linux. *(No corregido en el documento histórico de Codex para conservar evidencia íntegra; documentado en esta auditoría y `handoff-siguiente-actividad.md`.)*

## 2. Hallazgos Medios

### H-02 · Defensa incompleta en exclusión de secretos dentro de `inventory()` (`scope-policy.cjs:59`)
- **Evidencia:** `if (shape.test(s) && !excluded.some(v => typeof v === 'string' && v && s.includes(v)))` únicamente filtra `s` cuando el valor sensible `v` completo aparece íntegro como subcadena de `s`. Además, `excluded` carece de valor por defecto (`excluded = []`), arrojando `TypeError` si se omite el argumento.
- **Impacto demostrado en prueba:** un secreto largo (`client_secret`, `code_verifier`, `access_token`) cuyo prefijo o mitad en minúsculas (`v.slice(0, 12)`) aparezca en una URN compatible con `shape` **no** es excluido por `s.includes(v)` y queda en claro en `item.names`. Asimismo, como `shape` admite hasta `48` caracteres arbitrarios `[a-z0-9-]`, un proveedor hostil podría codificar identificadores o fragmentos dentro de ese segmento.
- **Propuesta de corrección futura (diferida hasta autorización):** añadir valor por defecto `excluded = []`, evaluar ventanas mínimas/fragmentos o listas estrictas, y mantener tratado `names` de `scope-review.cjs` como dato privado de administrador sin transcripción automática.

### H-03 · Ceguera diagnóstica de `shape` y asimetría clasificatoria en `summary()` (`scope-policy.cjs:8, 39-44`)
- **Evidencia:**
  1. `shape` exige exactamente 3 segmentos `urn:<ns>:<sub>:<res>:/read-only|/read-write`. Si Mercado Libre devuelve URNs de 2 o 4 segmentos o con `:read`, `validateOAuthScopes` falla cerrado correctamente, pero `names` queda `[]` y toda la información literal se pierde en `fingerprints` (HMAC dependiente de `stateHash`).
  2. `if (s.startsWith('urn:mp:')) counts.mp++` precede a `if (!m)`: `urn:mp:bad::/read-only` se cuenta en `mp` en lugar de `malformed`, y `URN:MP:...` en mayúsculas cae en `opaque` en lugar de `mp`/`malformed`.
- **Propuesta futura:** conservar el rechazo fail-closed sin relajar `validateOAuthScopes`, ajustar el orden de `malformed` / `mp` (case-insensitive) en `summary()` cuando se actualice `scope-policy.cjs` tras respuesta de Soporte ML.

### H-04 · Rotación de llaves `rekey` y solapamiento de rechazos (`admin.cjs:187`, `scope-review.cjs:11`)
- **Evidencia:** `admin.cjs rekey` solo consulta `WHERE tokens IS NOT NULL`, omitiendo `flows.scope`; retirar una clave antigua vuelve ilegible todo diagnóstico reciente dentro de los `7` días. Asimismo, `scope-review.cjs` toma solo `ORDER BY f.updated DESC LIMIT 1` sin filtrar `f.scope IS NOT NULL`, por lo que un segundo rechazo donde falló `inventory()` ocultaría un sobre válido previo.
- **Propuesta futura:** añadir comprobación en `rekey` para recifrar o advertir sobre `flows.scope` vigentes (`updated > now() - interval '7 days'`) y filtrar `AND f.scope IS NOT NULL` en `scope-review.cjs`.

### H-05 · Discrepancia sobre duplicados y cobertura entre `3A.1` y `3B.3A` (`commercial-environment.test.ts:699 vs 745`)
- **Evidencia:** el título antiguo (`L699`) declara que *"rechaza ... duplicados"*, pero no ejecuta ningún duplicado; `L745` acepta duplicados clásicos (`ok: true`, `duplicate: true`), mientras que `validateOAuthScopes` omite la propiedad `duplicate` al rechazar (`L22`), y el bloque `3C` no verificaba ni `egress.createMediator(enforceWindowDb: true)` ni `scope_missing` en `oauth.cjs`. *(Cubierto ahora en `oauth-granular-audit-3c.test.ts`.)*

### H-06 · Incompatibilidad sintáctica del adaptador histórico TypeScript (`apps/api/src/market/connection.ts:60-62`)
- **Evidencia:** en `testing`, `connection.ts:grant()` usa `/^[-\w.:]+(?: +[-\w.:]+)*$/` (rechaza el carácter `/` presente en URNs tipo `:/read-only`) y valida mediante `.every()` (subconjunto, no conjunto exacto ni exclusión explícita de `urn:mp:`). No afecta al entorno comercial aislado actual, pero impactará `F10.2B.4` si no se alinea tras recibir contrato oficial.

## 3. Hallazgos Bajos / Custodia operativa

### H-07 · Custodia de claves y credencial `<tunnel-uuid>.json` concentrada en `C:\Users\Conkers\.lumaes-custodia\` sin respaldo externo
- **Evidencia:** las dos llaves históricas (`KeyLumaesManager-20261213.txt` y `KeyLumaesManager-20261217.txt`) y `<tunnel-uuid>.json` están protegidas por NTFS exclusivamente para el propietario (`DESKTOP-A57VN67\Conkers:(OI)(CI)(F)`) y separadas de los `.box` en `D:\RespaldosLumaes\`. Sin embargo, la credencial del túnel y ambas llaves de recuperación coexisten en la misma carpeta de `C:` sin respaldo cifrado fuera de la estación (riesgo ante fallo o reinstalación de `C:`). Además, no existe archivo de llave separado fechado el 20-dic (`PROJECT_STATUS.md` explica que existen dos claves en `C:`; si el respaldo del 20-dic reutilizó la llave del 17-dic o una clave externa, debe confirmarse externamente sin exponer secretos).

### H-08 · Inconsistencias menores en documentación y limpieza de diff (`testing/status`)
- `docs/TESTING.md` (`L7`), párrafos secundarios de `PROJECT_STATUS.md`/`HANDOFF.md`/`CHANGELOG.md` conservan `811` pruebas junto a `819`, `docs/ROADMAP.md` omitía `preparacion-3c.md`, y `49421b6` reescribió terminaciones de línea completas en `commercial-environment.test.ts`. Además, `lumaui102` en consola `Consumo API` reporta aviso `404` menor por ausencia de `/favicon.ico`.
