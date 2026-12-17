# F10.2B.2A · Revisión del trabajo parcial de Codex

Al tomar la transferencia de responsabilidades tras la interrupción por cuota en Codex, se inspeccionaron íntegramente los artefactos creados sin commit entre las 10:32 y 10:45 del 17 de diciembre de 2026.

## Inventario heredado

- `infrastructure/docker/compose.commercial.yaml`: composición base `lumaescommercial` con `provision`, `postgres`, `redis`, `migrate`, `web`, `proxy`, `api`, `receiver`, `connector` (`profiles: [future]`) y nueve redes internas.
- `infrastructure/commercial/`: `Dockerfile`, `common.cjs`, `provision.cjs`, `schema.sql`, `guard.sql`, `oauth.cjs`, `receiver.cjs`, `server.cjs`, `admin.cjs`, `operator.py`, `private.yaml` y `tunnel.yml`.
- `scripts/commercial-trial.cjs` y `scripts/b2-trial.cjs`.
- Recursos Docker en ejecución o detenidos: imagen `lumaescommercial:2a`, 6 contenedores `lumb2aprivate-*` detenidos tras ejecutar `stop` (`generation=2`, `stopped=t`, 216 avisos y 15 flujos revocados) y 7 contenedores `lumaaudit141-*` activos con Vitest interrumpido antes de `scenarios` y `bff`.

## Componentes válidos reutilizados

1. Arquitectura de microsegmentación en 9 redes Docker `internal: true` sin puertos publicados.
2. Separación de almacenamiento comercial en PostgreSQL (`quarantine`) con función `preserve(...)` `SECURITY DEFINER`, tabla `installation`, `flows`, `notices`, `journal` y `permissions` (`guard.sql`).
3. Receptor comercial `receiver.cjs` con preservación textual de enteros de 64 bits (`ctx.source`), validación estricta de fechas y rechazo de claves duplicadas.
4. Políticas base de `oauth.cjs` (`auth.mercadolibre.com.mx`, `api.mercadolibre.com/oauth/token` y `/users/me`) y matriz de proxy TLS en `server.cjs`.
5. Volúmenes, claves y datos existentes en `lumb2aprivate` (conservados sin regenerar ni sobrescribir).

## Errores, brechas y mejoras aplicadas

1. **Separación física de secretos y `kid` versionado (`common.cjs`, `provision.cjs`, `schema.sql`, `guard_v2.sql`):** `provision.cjs` agrupaba contraseñas DB, Redis, `vault` y `pkce` dentro de `config` y carecía de `kid` versionado en `flows` e `installation`. Se separaron por archivo (`db_pass`, `redis_pass`, `pkce`, `vault_keys`, `owner_salt`, `owner_digest`, `csrf_key`, `client`), manteniendo compatibilidad de lectura con `lumb2aprivate`, y se añadió cifrado `v2.<kid>.<iv>.<body>.<tag>` con `sealKey`/`openKey`.
2. **Coordinación Redis y OAuth (`oauth.cjs`):** `api` verificaba `redis.ping()` al inicio pero `oauth.cjs` no consumía `state` atómicamente en Redis. Se añadió registro `SET flow:<hash> ... EX 120 NX` y consumo único con verificación de `del(...) === 1`, además de soporte `revoke` y protección ante `code`+`error` o parámetros repetidos.
3. **Rotación de claves y restauración (`admin.cjs`, `guard_v2.sql`):** Se añadió `upgrade_v2` (idempotente para actualizar `lumb2aprivate` sin perder datos), `rekey` transaccional (fallo seguro `missing-key` sin sobrescribir claves) y corrección de `verify` para insertar filas restauradas antes de instalar el trigger `changes`, evitando duplicar entradas en `journal`.
4. **Endurecimiento de Compose, mTLS y sesiones (`compose.commercial.yaml`, `Dockerfile`, `server.cjs`, `healthcheck.cjs`, `tunnel.yml`):** Se añadió `USER 1000:1000` en `Dockerfile`, `user: redis` y `healthcheck` en `redis`, `healthcheck.cjs` TLS en `web`/`api`/`receiver`/`proxy`, `init: true`, `mem_limit`, digest fijado para `cloudflared`, mTLS opcional/automático cuando existen certificados de par (`proxy` -> backends), tabla `panel_sessions` revocable en `STOP`, presentación completa de los 7 estados en `/integracion/mercadolibre`, y ajuste de `commercial-trial.cjs` para lectura dinámica de `generation` y estado `STOP`.
