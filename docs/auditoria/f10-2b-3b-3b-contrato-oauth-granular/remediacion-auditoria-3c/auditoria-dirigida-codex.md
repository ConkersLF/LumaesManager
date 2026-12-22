# Guía de auditoría dirigida para Codex (revisión posterior de la remediación)

## Propósito

Permitir que Codex audite de manera focalizada los cambios exactos de esta remediación sin reconstruir el contexto completo del repositorio ni ejecutar acciones sobre producción.

## 1. Archivos modificados a inspeccionar

| Archivo | Propósito del cambio | SHA-256 esperado (`infrastructure/commercial/`) |
| :--- | :--- | :--- |
| [`infrastructure/commercial/scope-policy.cjs`](../../../../infrastructure/commercial/scope-policy.cjs) | `H-02` + `H-03` (`scopes-3c-v1`, compat `scopes-3a-v1`, invariancia `validateOAuthScopes`) | `D12C6FE19A6805664DF889F7717D84E40B1850ED9C0949685540E0A8BAC307E5` |
| [`infrastructure/commercial/scope-review.cjs`](../../../../infrastructure/commercial/scope-review.cjs) | `H-04` (`selectAndOpenDiagnostic`, `--state`, respaldo desde `scope=NULL`, estados explícitos) | `430D64306A25A3D6D389A063A0259B6B562180DCA873271BBE4870EC45F1A823` |
| [`infrastructure/commercial/admin.cjs`](../../../../infrastructure/commercial/admin.cjs) | `H-04` (recifrado atómico de `flows.scope` vigentes en `rekey` dentro de `REPEATABLE READ`) | `37199DB126D8038288E43364869E0F654BF89F0CFEC312D6BA4B98F43CC8B9CD` |
| [`apps/api/test/commercial-environment.test.ts`](../../../../apps/api/test/commercial-environment.test.ts#L699-L745) | `H-05` (alineación de 2 títulos de prueba de duplicados clásicos, `+2/-2` líneas) | `N/A` (ver `git diff -- apps/api/test/commercial-environment.test.ts`) |
| [`apps/api/test/oauth-granular-audit-3c.test.ts`](../../../../apps/api/test/oauth-granular-audit-3c.test.ts) | `H-02`/`H-03`/`H-04`/Sección 17 (`8` pruebas negativas de seguridad) | `N/A` |
| [`docs/auditoria/f10-2b-3b-3b-contrato-oauth-granular/preparacion-3c.md`](../preparacion-3c.md#L16-L30) | `H-01` (comando PowerShell válido y separación Windows vs Linux/POSIX) | `N/A` |

Verificar adicionalmente mediante hash que [`oauth.cjs`](../../../../infrastructure/commercial/oauth.cjs), [`egress.cjs`](../../../../infrastructure/commercial/egress.cjs), [`common.cjs`](../../../../infrastructure/commercial/common.cjs), [`server.cjs`](../../../../infrastructure/commercial/server.cjs), [`schema.sql`](../../../../infrastructure/commercial/schema.sql), [`guard_v3.sql`](../../../../infrastructure/commercial/guard_v3.sql) y [`apps/api/src/market/connection.ts`](../../../../apps/api/src/market/connection.ts) no sufrieron cambios funcionales.

## 2. Puntos clave de verificación para Codex

1. **Corrección `H-02` (`scope-policy.cjs`):** confirmar que `excluded` omitido no lanza `TypeError`, no-arreglo falla cerrado (`names=[]`), vacíos dentro de arreglo no rompen URNs válidas, y fragmentos `>= 6` caracteres + variaciones de mayúsculas + IDs/alta entropía quedan en HMAC `fingerprints`.
2. **Clasificación `H-03` (`summary()`/`inventory()`):** verificar que `ml`, `ml_variant`, `mp`/`mp_indicator`, `other`, `malformed`, `urn_variant`, `case_variant` y `opaque` son estrictamente informativos.
3. **Invariancia OAuth:** comprobar que `validateOAuthScopes()` conserva exactamente sus decisiones previas ante los 20 vectores de prueba, sin normalizar mayúsculas ni aceptar URN o MP.
4. **Recuperación `H-04` (`scope-review.cjs`):** confirmar que un rechazo posterior `scope=NULL` permite abrir el previo válido de la misma generación exponiendo `latestRejection`, mientras que sobre corrupto devuelve `diagnostic_corrupt` (fail-closed) y jamás auto-selecciona otra generación ni opera fuera de `PREPARACION` sin `STOP`.
5. **Rotación `H-04` (`admin.cjs rekey`):** verificar que `rekey` recifra `flows.scope` vigentes (`updated > now() - 7 days`), falla con rollback ante llave faltante, conserva `flows.updated` e `item.until`, soporta `scopes-3a-v1` + `scopes-3c-v1`, y preserva `module.exports = admin`.
6. **Compatibilidad de sobres históricos:** confirmar apertura de `scopes-3a-v1` y rechazo `'closed'` ante AAD o versión alterada.

## 3. Comandos reproducibles seguros (`testing`)

### Subconjunto portátil en Windows PowerShell (`ML_MODE=disabled`)

```powershell
$env:APP_ENV='testing'
$env:RESOURCE_ENV='testing'
$env:ML_MODE='disabled'

.\node_modules\.bin\vitest.cmd run apps/api/test/oauth-granular-audit-3c.test.ts
.\node_modules\.bin\vitest.cmd run apps/api/test/commercial-environment.test.ts -t 'F10.2B.3B.3C|clasifica sin habilitar|aísla el inventario|valida estrictamente scopes'
```

Resultado esperado: `8 passed (8)` y `17 passed | 31 skipped (48)`.

### Comprobación de imagen separada y estado intacto de `lumaescommercial`

```powershell
docker image inspect lumaescommercial:f10-2b-3b-3c-remediacion --format '{{.Id}}'
docker compose ls -a
```

Imagen esperada: `sha256:390fc1c432831d0ce9d350eebbe1167eb44a00676042a0947dd2e9e1070331a9`, manteniendo `lumaescommercial` (`running(7)`) en `PREPARACION` sin cambios.

### Regresión completa Linux (`lumaaudit155` montando código/pruebas `:ro`)

Montar `apps/api/test:/workspace/apps/api/test:ro` e `infrastructure/commercial:/workspace/infrastructure/commercial:ro` en `lumaaudit155` y ejecutar:
`vitest run --exclude infrastructure/commercial/verify-provision.test.cjs --no-file-parallelism --no-color` → esperado `45 passed (45)` / `827 passed (827)`.
