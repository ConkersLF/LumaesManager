# F10.2B.2A · Cambios implementados

Resumen técnico de componentes heredados, completados, corregidos y creados dentro de `D:\Desarrollo\LumaesManager` en estricto cumplimiento de los límites de F10.2B.2A.

## Archivos creados en F10.2B.2A (nuevos o completados tras Codex)

### Infraestructura comercial (`infrastructure/docker/` e `infrastructure/commercial/`)

- [compose.commercial.yaml](file:///D:/Desarrollo/LumaesManager/infrastructure/docker/compose.commercial.yaml): manifiesto independiente `lumaescommercial` con perfiles `install`, `prepare` y `future`; límites `init: true`, `mem_limit: 256m`, `pids_limit: 96`, PostgreSQL con `fsync=on` y `scram-sha-256`, Redis con usuario no root (`redis`), `read_only: true`, `cap_drop: [ALL]`, `--maxmemory 64mb` y healthcheck; `cloudflared` fijado por digest en `profiles: [future]`; 9 redes `internal: true` y cero puertos publicados.
- [healthcheck.cjs](file:///D:/Desarrollo/LumaesManager/infrastructure/commercial/healthcheck.cjs): comprobación TLS activa para los cuatro servicios Node (`web`, `api`, `receiver`, `proxy`).
- [guard_v2.sql](file:///D:/Desarrollo/LumaesManager/infrastructure/commercial/guard_v2.sql): endurecimiento SQL aditivo e idempotente para bases ya inicializadas (checks `installation.mode` y `journal.category`, tabla `panel_sessions`, columnas `vault_kid`, `flows.kid`, `flows.scope`, `notices.scope`, `notices.reported`, `notices.attempts`, `preserve` con 10 parámetros y actualización restringida por columnas para el rol `oauth`).
- [common.cjs](file:///D:/Desarrollo/LumaesManager/infrastructure/commercial/common.cjs): validación estricta de secretos (`/run/secrets/` con `O_NOFOLLOW`, permisos `0400`/`0600`, rechazo de vacíos y claves repetidas, regla ASCII imprimible `[!-~]+` para Client Secret), `validateRing`, `ringMarker` y custodia `sealKey`/`openKey` AES-256-GCM con formato versionado `v2.<kid>` (retrocompatible en lectura con `v1.`).
- [provision.cjs](file:///D:/Desarrollo/LumaesManager/infrastructure/commercial/provision.cjs): separación física de archivos de secretos (`db_pass`, `redis_pass`, `pkce`, `vault_keys`, `owner_salt`, `owner_digest`, `csrf_key`, `client`), certificados de pares para mTLS (`proxy`/`web`/`api`/`receiver`), bloqueo si existen archivos previos en `/prior` o `/keys` y ACL Redis con `+getdel +eval`.
- [schema.sql](file:///D:/Desarrollo/LumaesManager/infrastructure/commercial/schema.sql) y [guard.sql](file:///D:/Desarrollo/LumaesManager/infrastructure/commercial/guard.sql): definición base comercial completa (`quarantine`) con privilegios por rol (`commercial_ddl`, `oauth`, `intake`, `panel`, `audit`, `archive`) y revocación total de `PUBLIC`.
- [oauth.cjs](file:///D:/Desarrollo/LumaesManager/infrastructure/commercial/oauth.cjs): coordinación OAuth/PKCE S256 con consumo atómico en Redis (`SET flow:<hash> ... EX 120 NX` y `DEL === 1`), cifrado `v2.<kid>`, preservación textual de IDs de 64 bits, rechazo de parámetros repetidos o `code`+`error`, `revoke` y barrera cerrada en `PREPARACION`.
- [receiver.cjs](file:///D:/Desarrollo/LumaesManager/infrastructure/commercial/receiver.cjs): parser JSON estricto sin depender de JSON nativo sobre enteros largos (`ctx.source`), validación calendario/ISO-8601, persistencia durable de `orders_v2`, `payments` y `messages` en estado `hold` con `unverified`, `variant` (`'var:'+id`) o `missing-id` y rechazo de claves repetidas o inyección anidada.
- [server.cjs](file:///D:/Desarrollo/LumaesManager/infrastructure/commercial/server.cjs): arranque cerrado rechazando modos distintos a `DESHABILITADO`/`PREPARACION` o variables de testing; aplicación automática de mTLS cuando hay certificados de pares; sesiones `panel_sessions` revocables; presentación de los 7 estados de cuarentena en `/integracion/mercadolibre` con botón `<button disabled>`; cierre `403` en mutaciones OAuth y `404` en `demo.lumaes.store`.
- [admin.cjs](file:///D:/Desarrollo/LumaesManager/infrastructure/commercial/admin.cjs) y [operator.py](file:///D:/Desarrollo/LumaesManager/infrastructure/commercial/operator.py): comandos `upgrade_v2`, `rekey` transaccional (fallo seguro `missing-key`), `stop` (revoca flujos y `panel_sessions`), `backup` cifrado AES-256-GCM y `verify` con carga previa al trigger `changes` y descifrado comprobado de tokens `held`.
- [Dockerfile](file:///D:/Desarrollo/LumaesManager/infrastructure/commercial/Dockerfile): ejecución con usuario no privilegiado `USER 1000:1000`.
- [tunnel.yml](file:///D:/Desarrollo/LumaesManager/infrastructure/commercial/tunnel.yml): túnel futuro aislado con `noTLSVerify: false`, `connectTimeout: 5s`, ruta `manager.lumaes.store`, rutas exactas de `api.lumaes.store`, `demo.lumaes.store -> http_status:404` y regla final `http_status:404`.
- [private.yaml](file:///D:/Desarrollo/LumaesManager/infrastructure/commercial/private.yaml) y [commercial-trial.cjs](file:///D:/Desarrollo/LumaesManager/scripts/commercial-trial.cjs): overlay privado y script de prueba adaptado para respetar `generation` dinámica y estado `STOP`.

### Código de aplicación y pruebas del monorepo

- [ml-integration.ts](file:///D:/Desarrollo/LumaesManager/apps/web/lib/ml-integration.ts): añadidos `CommercialQuarantineState`, `CommercialQuarantinePresentation` y `getCommercialQuarantinePresentation` sin modificar pantallas v01–v18 ni la lógica de laboratorio.
- [ml-integration.test.ts](file:///D:/Desarrollo/LumaesManager/apps/web/lib/ml-integration.test.ts): agregada prueba unitaria para los 7 estados de cuarentena comercial.
- [commercial-environment.test.ts](file:///D:/Desarrollo/LumaesManager/apps/api/test/commercial-environment.test.ts): nueva suite Vitest con 6 pruebas sobre secretos/custodia/`kid`, políticas OAuth y egreso, receptor comercial y variantes, presentación UI, composición comercial, túnel Cloudflare y conservación de `market_disabled`.

### Documentación

- 33 entregables en `docs/auditoria/f10-2b-2a-implementacion-entorno-comercial/` y paquete saneado `docs/auditoria/intercambio/f10-2b-2a-implementacion-entorno-comercial.zip`.
- Actualización de [CHANGELOG.md](file:///D:/Desarrollo/LumaesManager/CHANGELOG.md), [HANDOFF.md](file:///D:/Desarrollo/LumaesManager/docs/HANDOFF.md) y [PROJECT_STATUS.md](file:///D:/Desarrollo/LumaesManager/docs/PROJECT_STATUS.md).

## Componentes deliberadamente intactos

- Las 18 migraciones de Prisma (`packages/database/prisma/migrations/`) y las extensiones `f131.sql` y `f132.sql` (`packages/database/extensions/`).
- El bloque `market_disabled` en `MarketConnection`.
- Los archivos de desarrollo/testing (`compose.yaml`, `infrastructure/docker/compose.testing.yaml`, `scripts/b2-trial.cjs`, `scripts/local-https.cjs`, `scripts/frontend-testing.ps1`).
- Todos los entornos y volúmenes del propietario (`lumaes-manager`, `lumaf12local`, `lumaui102`, `lumareg102`, `Guacamole`, `rem.lumaes.store`).
