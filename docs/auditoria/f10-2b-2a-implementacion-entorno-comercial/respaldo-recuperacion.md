# F10.2B.2A · Respaldo y recuperación

Implementado en `backup` y `verify` de [admin.cjs](file:///D:/Desarrollo/LumaesManager/infrastructure/commercial/admin.cjs) y en el cliente operativo [operator.py](file:///D:/Desarrollo/LumaesManager/infrastructure/commercial/operator.py).

## Funcionamiento del respaldo (`backup`)

- Conecta exclusivamente con el rol de solo lectura `archive` dentro de una transacción `REPEATABLE READ`.
- Verifica fila única en `installation`, `checksum` reconocido y coincidencia del `marker` criptográfico (`ringMarker(ring, pkce, id)`).
- Extrae `installation`, `flows`, `notices`, `journal`, `permissions` y `panel_sessions`.
- Cifra `{dump, vault, vault_keys, pkce}` con AES-256-GCM usando una clave externa independiente de 32 bytes (`base64url`, 43 caracteres) suministrada por `stdin` y nunca almacenada en PostgreSQL ni en volúmenes de aplicación.
- `operator.py backup <ruta_absoluta_externa>` exige ruta absoluta fuera del repositorio, `umask 0o077` y escritura exclusiva (`open('x')` + `fsync`).

## Funcionamiento de la restauración verificada (`verify`)

1. Rechaza clave incorrecta, vacía o sobre alterado antes de tocar PostgreSQL.
2. Valida longitud `1` de `installation`, `version === 1`, `id` coincidente, `checksum` y `marker`.
3. Crea una base aislada nueva `restore_<hex>` a partir de `template0`, revoca acceso `PUBLIC` y reconstruye tablas.
4. Carga todas las tablas mediante `json_populate_recordset` **antes** de crear los triggers de `journal` (evitando duplicar entradas de auditoría durante la restauración).
5. Descifra y verifica cada fila `flows` en estado `held` mediante `openKey` (`refresh` presente e `identity_id === seller`).
6. Deja la instancia restaurada con `stopped = true`, `mode = 'DESHABILITADO'` y todas las `panel_sessions` revocadas (`revoked = true`).

## Evidencia sintética y alcance

- Verificado en `lumb2aprivate`: `restored restore_09bee675ee6e2ec4 0 216` (rechazando clave ajena, clave vacía y caja truncada).
- Verificado en ensayo efímero con token `held` rotado a `k2`: `restored restore_5eead007fa27ad0a 1 0`.
- **Limitación:** al ensayarse en el mismo equipo Docker local, esto acredita integridad criptográfica y de esquema, **no** recuperación ante pérdida física total del servidor hasta validar almacenamiento cifrado externo en el host futuro.
