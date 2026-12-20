# Conservación de identidad, credenciales y material criptográfico

## Garantías cumplidas durante F10.2B.2B.2

Durante toda esta actividad se mantuvo estrictamente intacta la instalación comercial `lumaescommercial`:

1. **Sin re-ejecución de `Provision`**: no se invocó `commercial-provision.ps1 -Action Provision` ni `provision.cjs` sobre `lumaescommercial`. Todos los volúmenes de secretos conservan su generación original y sus permisos POSIX verificados por `VerifyProvision`.
2. **Identidad `OWNER`, `Seller ID` y `marker` sin cambios**:
   - `owner_salt`, `owner_digest` y `csrf_key` en `lumaescommercial_webkey` no sufrieron modificación ni lectura directa de contenido plano.
   - `installation.id`, `installation.seller`, `installation.app`, `installation.marker`, `installation.vault_kid`, `installation.mode='PREPARACION'`, `installation.stopped=false` y `installation.generation=1` permanecen inalterados.
3. **`Client Secret` y `tunnel.json` conservados en estado diferido**:
   - Confirmado por `VerifyProvision`: `CLIENT_DEFERRED` y ausencia de credencial Cloudflare en `lumaescommercial_tunnelkey`.
4. **Cero regeneración de claves criptográficas**:
   - El llavero `vault_keys` y el material `pkce` en `lumaescommercial_apikey` y `lumaescommercial_admin` no fueron reescritos ni rotados; no existe pérdida de claves ni divergencia con `installation.marker`.
5. **Cero operaciones `STOP` ni de recuperación sobre el ambiente vivo**:
   - No se ejecutó `admin.cjs stop`, `rekey` ni `rehydrate` sobre `lumaescommercial`.
   - Toda prueba sintética destructiva y de restauración se aisló en `lumb2aprivate` y en la instancia desechable `b2b2rec` (con identidades y volúmenes propios, ya eliminada).
6. **Confirmación final posterior al último cambio**:
   - `VerifyProvision` posterior a la última edición entregó `POSIX_OK OWNER_MATERIAL_OK BINDING_OK TLS_OK VAULT_OK / READ_ONLY_OK SCHEMA_GUARD_OK ROLES_OK PREPARACION STOP=false GENERATION=1 CLIENT_DEFERRED ZERO_ACTIVITY`.
   - `quarantine` registró `notices=0 flows=0 permissions=0 journal=0 panel_sessions=0 api_audit=0` en `8271551` bytes (`8078 kB`).
