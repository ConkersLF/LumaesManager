# Retención y recuperación del diagnóstico cifrado

Se revisaron `infrastructure/commercial/scope-review.cjs`, `scope-policy.cjs`, `admin.cjs`, `oauth.cjs` y `schema.sql`, validando la consulta SQL de `scope-review.cjs` mediante sonda controlada en PostgreSQL 18 (`lumaaudit155` con tablas temporales y `ROLLBACK`).

## 1. Reglas de selección y vigencia (`7` días)

La consulta SQL de `scope-review.cjs:11` impone conjuntamente:
- `i.id = $1 AND i.app = $2 AND i.seller = $3`
- `NOT i.stopped AND i.mode = 'PREPARACION'`
- `i.generation = f.generation`
- `f.status = 'rejected' AND f.tokens IS NULL AND f.identity_id IS NULL`
- `f.reason IN ('scope_unexpected', 'scope_missing')`
- `f.updated > now() - interval '7 days'`
- `ORDER BY f.updated DESC LIMIT 1`

Además, `scope-policy.cjs:71` valida al abrir que `item.until > Date.now()` (`+7 días` desde la creación del inventario). Confirmado mediante sonda PostgreSQL: si existe una ventana puntual abierta (`AUTORIZACION_PUNTUAL`), `stopped = true`, otra generación o antigüedad `> 7 días`, la consulta devuelve `0` filas.

## 2. Purga física, respaldos, `rekey` y `STOP`

1. **Ausencia de purga física tras vencimiento (`schema.sql`, `oauth.cjs`, `admin.cjs`):**
   - Pasados `7` días, `scope-review.cjs` deja de seleccionar la fila y `review()` rechaza abrirla, pero los bytes cifrados de `flows.scope` permanecen indefinidamente en la tabla `flows` de PostgreSQL.
   - `CloseAuthWindow`, `revoke` (`oauth.cjs:410`) y `stop` (`admin.cjs:203`) limpian `code`/`verifier`/`tokens`/`kid`, pero ninguno borra `flows.scope`.
   - Un `UPDATE` directo futuro sobre `flows.scope` disparará el trigger `changes` (`record_change()`, `schema.sql:94`), añadiendo registros en `journal` si no se diseña una purga específica controlada.
2. **Persistencia en respaldos (`.box`):**
   - `archive` tiene `SELECT ON ALL TABLES` (`schema.sql:149`), y `admin.cjs backup` exporta íntegramente `flows`, por lo que las filas `rejected` y su columna `flows.scope` se copian en cada respaldo posterior al rechazo hasta que caduque el entorno o se purgue explícitamente.
3. **Rotación de llaveros (`rekey` en `admin.cjs:182-196`):**
   - **Hallazgo comprobado en código y prueba independiente:** `admin.cjs:187` consulta `SELECT state,generation,tokens,kid FROM flows WHERE tokens IS NOT NULL FOR UPDATE`. Como en rechazos `tokens` es `NULL`, **`rekey` nunca recifra `flows.scope`**.
   - Si se ejecuta `rekey` (`k1 -> k2`) y se retira `k1` del anillo antes de inspeccionar un rechazo reciente, `review()` arroja `'missing-key'` y el diagnóstico queda irreversiblemente inaccesible.
4. **Cambios de generación y `STOP` (`admin.cjs:197-205`):**
   - `EmergencyStop` (`stop`) incrementa `generation = generation + 1`, fija `stopped = true` y cambia todos los flujos no revocados a `status = 'revoked'`. Desde ese momento `scope-review.cjs` no puede abrir ningún diagnóstico anterior (ni por `generation`, ni por `stopped`, ni por `status`, ni aunque existiera en BD sin rehidratar).
5. **Rehidratación (`admin.cjs rehydrate`):**
   - Restaura filas históricas de `flows` (deshabilitando temporalmente trigger `changes`), pero fuerza `installation.stopped = true` y `mode = 'DESHABILITADO'`, por lo que tampoco permite consultar `scope-review.cjs` en una instalación rehidratada sin transición explícita autorizada.
6. **Riesgo de enmascaramiento de dos rechazos consecutivos:**
   - Si el intento N fue `scope_unexpected` con `flows.scope` válido y el intento N+1 falla el cifrado (`scope_inventory_unavailable` dejando `flows.scope = NULL`), `ORDER BY f.updated DESC LIMIT 1` seleccionará el intento N+1 (`NULL`) y `scope-review.cjs` fallará con `scope_review_unavailable`, ocultando el sobre válido previo del intento N.

## 3. Matriz de recuperabilidad ante un rechazo futuro

| Tipo de evidencia | Clasificación | Detalle técnico |
|---|---|---|
| Nombres de tokens que cumplen `shape` (3 segmentos minúscula + `/read-only`\|`/read-write`) no incluidos en `excluded`, dentro de `7` días, sin `rekey` destructivo ni `STOP` | **Evidencia recuperable** | Descifrable localmente por operador con `/keys/admin` mediante `scope-review.cjs` en `PREPARACION`. |
| Contadores de `summary` en log `oauth_scope` (`length`, `count`, `unique`, `read`, `write`, `offline_access`, `ml`, `admin`, `mp`, `other`, `malformed`, `opaque`, `ro`, `rw`) | **Evidencia recuperable** *(solo resumen)* | Persistida en stdout/stderr de `api` (no reconstruye cadenas originales). |
| Tokens válidos en RFC 6749 que salen de `shape` (2 o 4 segmentos, `:read`, mayúsculas) y elementos en `fingerprints` | **Evidencia no reversible** | Solo existe `HMAC-SHA256` ligado al `stateHash` del intento; sirve para verificar candidatos concretos en el mismo intento, no para recuperar el literal ni correlacionar entre intentos distintos. |
| Cadena bruta con fallo sintáctico (`scope_invalid_format`, `scope_too_long`, `scope_empty`, `scope_omitted`) y cuerpo OAuth completo / tokens | **Información nunca conservada** | No se ejecuta `inventory()`, `flows.scope` queda `NULL` y los tokens no se persisten ni se registran. |
| Diagnóstico de rechazo tras `> 7 días`, tras `rekey` retirando clave antigua o tras `EmergencyStop` | **Evidencia parcialmente recuperable -> no reversible en flujo normal** | Caducidad/filtro bloquean lectura en `scope-review.cjs`; sin la llave antigua en anillo, ni siquiera un operador con acceso BD puede descifrar el sobre AES-GCM. |
| Rechazos históricos del 17-18 de diciembre (`F10.2B.3B.2` y `3B.3`) | **Información nunca conservada / ausente en BD actual** | Ocurrieron antes de `3B.3A` (`scope` fue `NULL` en ambos) y la instalación actual del 20-dic fue aprovisionada limpiamente sin rehidratación. |
