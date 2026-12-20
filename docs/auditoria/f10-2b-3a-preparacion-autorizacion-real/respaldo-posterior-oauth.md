# Respaldo cifrado y recuperación posterior a OAuth (`b3asynth` -> `b3arec`)

## 1. Conservación de tablas v4 y descifrado de tokens `held`

Se actualizó `admin.cjs` (`backup`, `verify`, `rehydrate`) para incluir la tabla aditiva `auth_windows` (cuando existe `guard_v3.sql`, checksum `KNOWN_V4_GUARDED` `c16ZyAKV4zWe...`) sin perder compatibilidad con respaldos v1/v2/v3 de `lumaescommercial` (`7` tablas). Adicionalmente se corrigió:

1. **Orden DDL en `rehydrate`:** ejecutar `guard_v2` y la extensión del `CHECK` de `journal` (`auth_opened`, `auth_closed`, `grant_revoked`) **antes** de insertar `dump['journal']`, evitando conflicto de restricción sobre filas históricas de autorización puntual.
2. **Sincronización de secuencia:** ejecución de `setval(pg_get_serial_sequence('public.api_audit','id'), ...)` tras poblar `api_audit`, previniendo colisiones futuras de clave primaria después de restaurar en frío.

## 2. Resultado del ensayo sintético posterior a OAuth

1. **Estado respaldado en `b3asynth` (tras `OpenAuthWindow`, `held` validado, `CloseAuthWindow` y `6` notificaciones incluyendo tolerancia a caída de Redis):**
   - Cifrado con `AES-256-GCM` (`commercial-backup-v1`, `format=2`, `backup_version=2`, clave de 43 caracteres Base64URL generada con `GenerateKey`).
2. **`admin.cjs verify`:**
   - Resultado literal: `POST_OAUTH_BACKUP_VERIFY_OK: restored restore_a78802cd42a82422 1 6 format=2 schema=c16ZyAKV4zWe mode=PREPARACION gen=1 deferred=true`.
   - Comprobó `1` flujo `held` descifrado con `vault_keys` + `AAD` + `identity_id = seller` y `6` avisos en base temporal aislada destruida al finalizar.
3. **Rehidratación en frío en proyecto separado `b3arec` (`provision restore` + `migrate` + `guard` + `rehydrate`):**
   - Resultado literal: `POST_OAUTH_REHYDRATE_OK: rehydrated quarantine 1 6 format=2 schema=c16ZyAKV4zWe mode=PREPARACION gen=1 deferred=true`.
   - Validó conservación íntegra de `id`, `marker`, `vault_keys`, `pkce`, `1` flujo `held` descifrable, `6` notificaciones, `auth_windows` e historial `api_audit` bajo nuevas credenciales locales de servicios e `OWNER`, quedando el destino recuperado en `stopped=true` y `mode='DESHABILITADO'`.

> Por alcance `F10.2B.3A`, no se ejecutó respaldo adicional ni alteración alguna sobre la instancia viva `lumaescommercial`.
