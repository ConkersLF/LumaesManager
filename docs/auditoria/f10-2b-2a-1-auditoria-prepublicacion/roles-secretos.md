# F10.2B.2A.1 · Auditoría de roles SQL y custodia de secretos

Verificado directamente en `lumb2aprivate-postgres-1` tras `upgrade_v2` y en pruebas unitarias/contenedor de [common.cjs](file:///D:/Desarrollo/LumaesManager/infrastructure/commercial/common.cjs) y [provision.cjs](file:///D:/Desarrollo/LumaesManager/infrastructure/commercial/provision.cjs).

## Inventario real comprobado en PostgreSQL (`quarantine`)

- **`SECURITY DEFINER` y `search_path`:**
  - `preserve(...)`: propietario `commercial_ddl`, `prosecdef = t`, `proconfig = {"search_path=pg_catalog, public"}`, referencias internas cualificadas (`public.installation`, `public.notices`).
  - `record_change()`: propietario `commercial_ddl`, `prosecdef = t`, `proconfig = {"search_path=pg_catalog, public"}`, inserción cualificada (`public.journal`).
- **Propiedad de objetos (`pg_class`):** todas las relaciones y secuencias (`api_audit`, `api_audit_id_seq`, `flows`, `installation`, `journal`, `notices`, `panel_sessions`, `permissions`) pertenecen a `commercial_ddl` (`rolcanlogin = f`, sin superusuario).
- **Aislamiento verificado por rol (`10` consultas negativas `SQLSTATE 42501` en `commercial-trial.cjs` + `15` previas):**
  - `intake`: solo `SELECT` columnas no secretas de `installation` y `EXECUTE` en `preserve(...)`; bloqueado frente a `flows`, `notices` (directo), `permissions`, `api_audit`, `journal` y secretos.
  - `oauth`: `SELECT/INSERT/UPDATE(browser_hash,verifier,code,tokens,kid,scope,identity_id,status,reason,updated)` en `flows` (sin `DELETE` y sin mutar `expires`), `INSERT/SELECT` en `permissions`, `INSERT` en `api_audit`; bloqueado frente a `notices` y `panel_sessions`.
  - `panel`: `SELECT` público en `installation`, `SELECT(status,reason,identity_id,created,updated,session_hash)` en `flows`, `SELECT/INSERT/UPDATE` en `panel_sessions` (sin `DELETE`), `SELECT` en `api_audit` (sin `DELETE`); sin acceso a `tokens`, `code`, `verifier` ni `permissions`.
  - `audit`: solo `SELECT` en `journal`, `api_audit` y columnas públicas de `installation`.
  - `archive`: solo lectura (`SELECT`) para respaldos cifrados.
  - `proxy`: sin credenciales SQL ni de Redis.

## Secretos en `/run/secrets/` y montaje `:ro`

- Separación física en volúmenes individuales montados `:ro` (`webkey`, `apikey`, `receiverkey`, `proxykey`, `admin`) y credenciales de arranque en `/run/bootstrap:ro` (`pgkey`, `rediskey`).
- Validaciones comprobadas en `common.cjs`: rechazo de nombres inválidos, `O_NOFOLLOW` (enlaces simbólicos bloqueados), `st.uid === process.getuid()`, archivo regular sin bits de grupo/otros (`!(mode & 0o077)`), UTF-8 fatal no vacío sin espacios iniciales, prohibición de claves nulas o repetidas, rechazo de versión de esquema incompatible (`version !== 1`), y rechazo de `provision.cjs` cuando `/prior` o `/keys/*` ya contienen archivos o cuando faltan claves anteriores durante `rekey` (`missing-key`).
