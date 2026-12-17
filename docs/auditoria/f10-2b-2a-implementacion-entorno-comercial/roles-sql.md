# F10.2B.2A · Roles y privilegios SQL

Definidos en [schema.sql](file:///D:/Desarrollo/LumaesManager/infrastructure/commercial/schema.sql), [guard.sql](file:///D:/Desarrollo/LumaesManager/infrastructure/commercial/guard.sql) y [guard_v2.sql](file:///D:/Desarrollo/LumaesManager/infrastructure/commercial/guard_v2.sql).

| Rol | Privilegios efectivos en `quarantine` | Restricciones verificadas |
|---|---|---|
| `commercial_ddl` | `NOLOGIN`, propietario de todas las tablas, funciones (`preserve`, `record_change`) y triggers | No puede iniciar sesión |
| `oauth` | `SELECT(id,version,generation,stopped,app,seller,lab,mode,vault_kid,marker)` en `installation`; `SELECT,INSERT,UPDATE(verifier,code,tokens,kid,scope,identity_id,status,reason,updated)` en `flows`; `INSERT,SELECT` en `permissions` | Sin `DELETE`, sin `notices`, sin `panel_sessions`, sin escritura directa en `journal` |
| `intake` | `SELECT(id,version,generation,stopped,app,seller,lab,mode,vault_kid)` en `installation`; `EXECUTE` en `preserve(...)` (`SECURITY DEFINER`) | Sin lectura ni borrado directo en `notices`, `flows`, `permissions`, `journal` ni `marker` |
| `panel` | `SELECT` columnas públicas en `installation`; `SELECT(status,reason,identity_id,created,updated)` en `flows`; `SELECT,INSERT,UPDATE` en `panel_sessions` | Sin acceso a `tokens`, `code`, `verifier`, `session_hash`, `browser_hash`, `permissions`, `notices` |
| `audit` | `SELECT` en `journal` y columnas no secretas de `installation` | Sin acceso a `flows`, `permissions` ni `panel_sessions` |
| `archive` | `SELECT ON ALL TABLES IN SCHEMA public` (solo lectura para respaldo) | Sin `INSERT`, `UPDATE`, `DELETE` ni `DDL` |

`PUBLIC` tiene revocado todo acceso sobre las bases `quarantine`, `postgres` y `template1`, sobre el esquema `public` y sobre las funciones. Todas las 15 consultas negativas probadas entre roles arrojaron `SQLSTATE 42501` (`insufficient_privilege`).

## Deuda de endurecimiento documentada

- El rol `postgres` se reserva únicamente para los trabajos administrativos `migrate`, `guard`, `upgrade_v2`, `rekey`, `stop` y creación de la base temporal `restore_<hex>` durante `verify`.
- Los roles de aplicación (`oauth`, `intake`, `panel`, `audit`, `archive`) reciben contraseñas CSPRNG de 32 bytes generadas por `provision.cjs`.
