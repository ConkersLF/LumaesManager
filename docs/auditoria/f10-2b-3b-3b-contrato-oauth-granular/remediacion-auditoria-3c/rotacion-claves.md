# H-04 (Parte 2) — Rotación atómica de claves y preservación de diagnósticos en `admin.cjs`

## Archivo modificado

- [`infrastructure/commercial/admin.cjs`](../../../../infrastructure/commercial/admin.cjs) (`SHA-256`: `37199DB126D8038288E43364869E0F654BF89F0CFEC312D6BA4B98F43CC8B9CD`, cambio `+22/-1` líneas).
- Conserva íntegramente `module.exports = admin` requerido por [`server.cjs`](../../../../infrastructure/commercial/server.cjs#L198) (`require('./admin.cjs')(b, role)`).

## Alternativa arquitectónica seleccionada

Entre:
- **Alternativa A:** Recifrar atómicamente los diagnósticos vigentes durante `rekey`.
- **Alternativa B:** Bloquear la retirada de una clave mientras existan diagnósticos vigentes dependientes.

Se implementó la **Alternativa A**, por ofrecer menor riesgo operativo y mejor continuidad diagnóstica dentro de la arquitectura transaccional existente: permite completar rotaciones de llavero planificadas sin obligar a esperar 7 días ni provocar pérdida silenciosa de inventarios diagnósticos todavía vigentes. Adicionalmente, la verificación estricta dentro de la transacción aporta la salvaguarda de Alternativa B frente a errores: si `newRing` ya omitió una llave necesaria antes de recifrar, `rekey` **aborta y hace rollback** evitando huérfanos.

## Comportamiento implementado en `admin.cjs rekey`

1. **Aislamiento transaccional:** opera dentro de la misma transacción SQL `REPEATABLE READ` que recifra `flows.tokens` y actualiza `installation.vault_kid` / `marker`.
2. **Alcance acotado de filas:** consulta únicamente `flows.scope` vigentes (`updated > now() - interval '7 days'`) vinculables al contexto de instalación/generación.
3. **Apertura segura y compatibilidad versionada:** invoca `review(newRing, diagBinding, drow.scope)` soportando tanto sobres `scopes-3c-v1` como históricos `scopes-3a-v1`:
   - Si el sobre expiró lógicamente (`err.message === 'expired'`), lo omite sin fallar la rotación.
   - Si falta la llave antigua en `newRing` (`'missing-key'`) o el sobre está corrupto (`'closed'`), interrumpe y ejecuta **rollback completo**, dejando `flows.tokens`, `flows.scope`, `vault_kid` y `marker` intactos.
4. **Resellado preservando ventana e integridad:** resella el payload bajo `newRing.active` preservando el prefijo AAD original (`item.version`), la fecha de expiración original (`item.until`) y la columna SQL `flows.updated` original, evitando así que una rotación prolongue artificialmente la retención de 7 días.
5. **Trazabilidad en auditoría:** registra `:scopes=<n>` en el evento correspondiente de `journal`.

## Requisito operativo verificado con respaldos (`admin.cjs:227`)

En las pruebas de laboratorio aislado (`lumaremed3c`) se confirmó que `admin.cjs backup` valida `i.marker === b.marker || i.marker === ringMarker(b.ring, b.pkce, b.id)`. Por ello, después de ejecutar `rekey` en PostgreSQL y antes de emitir un nuevo `.box`, el procedimiento operativo exige actualizar el volumen de secretos activos (`/keys/admin/vault_keys` y `config.marker`) al nuevo llavero (`k2`); en caso contrario, el respaldo falla de manera segura impidiendo exportar un `.box` con marcador desincronizado.

## Evidencia en sandbox `lumaremed3c` (sin tocar `lumaescommercial`)

- Intento erróneo retirando `k1` antes de recifrar: **rollback atómico** (`flows.scope` y `vault_kid` conservados).
- Rotación escalonada (`k1+k2`), posterior retirada de `k1` y sincronización de secretos en sandbox (`SYNC_OK`): `scope-review.cjs` leyó el diagnóstico recifrado bajo `k2` exclusivamente, `admin.cjs backup` + `verify` (`VERIFY_OUT=restored ... deferred=true`) aprobaron y `Rehydrate` reconstruyó en modo cerrado (`DESHABILITADO`, `stopped=true`).
