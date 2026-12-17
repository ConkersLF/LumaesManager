# F10.2B.2A.1 · Resumen ejecutivo de auditoría técnica y prepublicación

**Dictamen:** **APTO PARA DECISIÓN DE PUBLICACIÓN CONTROLADA (`F10.2B.2B`) EN MODO `PREPARACION`**, sin hallazgos críticos ni altos pendientes, conservando cero credenciales reales, cero operaciones comerciales reales y todos los entornos del propietario intactos.

## 1. Hallazgos críticos y altos detectados y resueltos

1. **OAuth entre subdominios y bloqueos reales en Chromium (`H-01`, `H-02`, `H-07`):**
   - Implementado `GET /auth/mercadolibre/prepare` en `api.lumaes.store` (patrón `F10.2A.2`) emitiendo `__Host-flow` host-only con vigencia escalonada (`prepare=30s`, `auth=300s`, `confirm=120s`) + retorno limpio `/integracion/mercadolibre/continue` para reacoplar `__Host-owner` (`SameSite=Strict`).
   - Al ejecutar el flujo con Chromium real sobre HTTPS (`manager.lumaes.store`, `api.lumaes.store`, `provider.mercadolibre.test`), se detectaron y corrigieron **tres fallos reales de navegador** no visibles en pruebas unitarias: `Referrer-Policy: no-referrer` causando `Origin: null` en `<form method="post">` (`server.cjs` pasó `same-origin` en HTML del panel manteniendo `no-referrer` hacia fuera), `CSP form-action 'self'` abortando redirecciones hacia `prepare` (resuelto con `fetch(..., { redirect: 'error' })` y nonce CSP), y omisión de cabecera `accept` en el reenvío de `proxy`.
   - También se corrigió el permiso SQL `UPDATE(browser_hash)` manteniendo `expires` inmutable y añadiendo validación de error oficial ML `error_description`.
2. **Mediador de egreso y auditoría API (`H-04`):** creado [egress.cjs](file:///D:/Desarrollo/LumaesManager/infrastructure/commercial/egress.cjs) utilizable como proceso separado, bloqueando `PREPARACION`/`DESHABILITADO`, `refresh_token`, rutas fuera de `POST /oauth/token` (`authorization_code`) + `GET /users/me`, literales IP, rangos privados/metadatos y redirecciones, con persistencia saneada en `quarantine.api_audit` y contratos tipados en [ml-integration.ts](file:///D:/Desarrollo/LumaesManager/apps/web/lib/ml-integration.ts).
3. **Protección de cuarentena del receptor (`H-03`):** ráfaga `missing-id` acotada (`429` tras 60/min), rechazo temprano `Content-Length > 8192` e índice/sub-cuota SQL en `preserve()` reservando > `160 MiB` de la cuota `256 MiB` para eventos canónicos con `_id`.
4. **Recuperación integral y healthcheck mTLS (`H-05`, `H-06`):** `healthcheck.cjs` envía certificado/llave mTLS propios; `backup` formato `2` + `provision.cjs restore` + `rehydrate` validaron reconstrucción completa sobre 8 volúmenes vacíos nuevos; `cloudflared ingress validate` aprobó [tunnel.yml](file:///D:/Desarrollo/LumaesManager/infrastructure/commercial/tunnel.yml).

## 2. Evidencia de verificación tras el último cambio funcional

- **Navegador real Chromium (`14/14`):** flujo entre subdominios, cookies host-only, replay, revocación, `error_description`, PKCE inválido, cookie/`state` inválidos, expiración, dos pestañas competidoras (`[200, 400]`), sesión sustituida, logout durante flujo y `STOP` (`ALL_14_CHROMIUM_OAUTH_SCENARIOS_PASS` + `BRW_EGRESS_AND_API_AUDIT_OK count=10`).
- **Receptor privado y recuperación:** `lumb2aprivate` (`commercial-trial.cjs` `PASS`, `642` avisos, P95 `4.961 ms`, `10` SQL negativas `42501`, `SECURITY DEFINER` con `owner=commercial_ddl` y `search_path=pg_catalog, public`), corte `429` en ráfaga `missing-id` + `200` canónico y `FULL_REHYDRATE_RECOVERY_AND_HEALTH_OK`.
- **Regresión completa del monorepo (`lumaaudit141`):** `compile` (`prisma generate` + `Next.js 16.4.6` build), `typecheck`, `lint`, **`42` archivos / `768` pruebas Vitest aprobadas**, **`79` escenarios históricos aprobados**, `BFF`, `check`, `probe` y **Playwright UI v01–v18 (`60/60`, `52` HTTP 200)**.
- **Docker:** `lumaaudit141` y `lumb2aprivate` detenidos ordenadamente conservando sus volúmenes; `27` contenedores del propietario (`lumaes-manager`, `lumaf12local`, `Guacamole`, `cloudflared` / `rem.lumaes.store`) intactos.
