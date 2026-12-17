# F10.2B.2A · Aprovisionamiento de secretos

Implementado en [provision.cjs](file:///D:/Desarrollo/LumaesManager/infrastructure/commercial/provision.cjs) y leído mediante [common.cjs](file:///D:/Desarrollo/LumaesManager/infrastructure/commercial/common.cjs).

## Separación física por servicio (`/run/secrets/`)

- **`api` (`apikey`):** `config` (metadatos sin secretos), `client` (Client Secret OAuth), `db_pass` (`oauth`), `redis_pass`, `pkce`, `vault_keys` (anillo JSON versionado), `cert`, `key`, `proxy` (certificado mTLS), `web`.
- **`web` (`webkey`):** `config`, `db_pass` (`panel`), `owner_salt`, `owner_digest` (`scrypt`), `csrf_key`, `api`, `proxy`, `cert`, `key`.
- **`receiver` (`receiverkey`):** `config`, `db_pass` (`intake`), `proxy`, `cert`, `key`.
- **`proxy` (`proxykey`):** `config`, `web`, `api`, `receiver` (solo certificados públicos de pares), `cert`, `key`.
- **`admin` (`admin`):** `config` (`marker`), `pg_pass`, `archive_pass`, `db_roles`, `vault_keys`, `pkce` (y `trial` solo si `lab=true`).
- **`pg` / `redis`:** `pgkey/pass` y `rediskey/users` (ACL con hash SHA-256 limitado a `~flow:*`), montados `:ro` en `/run/bootstrap`.

## Validaciones en tiempo de lectura (`common.cjs`)

1. Rechaza nombres fuera de `^[a-z0-9_]+$`.
2. Abre con `O_RDONLY | O_NOFOLLOW | O_NONBLOCK` (bloquea enlaces simbólicos).
3. Exige archivo regular (`isFile()`), `uid` coincidente, `nlink === 1`, modo sin bits de grupo/otros (`!(mode & 0o077)`), tamaño `1..65536` bytes y UTF-8 estricto no vacío.
4. Para `Client Secret`: acepta cualquier cadena ASCII imprimible no vacía sin espacios (`/^[!-~]+$/`), sin imponer longitudes ni prefijos arbitrarios no exigidos por Mercado Libre.
5. Verifica que las claves de 32 bytes (`vault_keys`, `pkce`, contraseñas DB/Redis) no sean nulas ni reutilizadas entre sí o con `client`.
6. `provision.cjs` se niega a ejecutarse si `/prior` (`pgdata`) o cualquier directorio de `/keys/*` ya contiene archivos.
