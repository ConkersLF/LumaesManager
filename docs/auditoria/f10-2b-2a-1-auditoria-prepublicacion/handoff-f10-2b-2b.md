# F10.2B.2A.1 · Handoff a F10.2B.2B (Publicación controlada)

**Estado:** **F10.2B.2B**, **F10.2B.3** y **F13.3** permanecen bloqueadas en espera de decisión y autorización expresa del propietario.

## Impedimentos técnicos cerrados en F10.2B.2A.1

1. **OAuth entre subdominios (`__Host-flow` y `SameSite=Strict`):** resuelto con `GET /auth/mercadolibre/prepare` en `api.lumaes.store`, `GET /integracion/mercadolibre/continue`, `Referrer-Policy: same-origin` en HTML del panel, `accept` en proxy y `fetch(..., { redirect: 'error' })` con CSP nonce; verificado end-to-end en 14 escenarios con Headless Chromium real.
2. **Egreso y auditoría API:** creado mediador dedicado [egress.cjs](file:///D:/Desarrollo/LumaesManager/infrastructure/commercial/egress.cjs) (`POST /oauth/token` `authorization_code` y `GET /users/me`, rechazo de `refresh_token`, DNS privado/metadatos y redirecciones `3xx`), tabla SQL `api_audit` y contrato TypeScript futuro en [ml-integration.ts](file:///D:/Desarrollo/LumaesManager/apps/web/lib/ml-integration.ts).
3. **Abuso en receptor:** protegida la cuota `256 MiB` con corte `429` (`MAX_MISSING_ID_PER_MIN = 60`), índice parcial `notices_reason_abuse_idx` y reserva SQL > `160 MiB` para avisos con identificador externo.
4. **Salud mTLS y recuperación integral:** corregido [healthcheck.cjs](file:///D:/Desarrollo/LumaesManager/infrastructure/commercial/healthcheck.cjs) para mTLS, validado [tunnel.yml](file:///D:/Desarrollo/LumaesManager/infrastructure/commercial/tunnel.yml) offline con `cloudflared` (`OK`), y verificado `provision.cjs restore` + `rehydrate` en 8 volúmenes limpios.

## Decisiones que corresponden exclusivamente al propietario antes de iniciar F10.2B.2B

1. Elegir alternativa de alojamiento (**Alternativa A**: Windows Docker Desktop temporal controlado vs **Alternativa B**: VPS/dedicado Linux independiente recomendado).
2. Autorizar la ventana de publicación en `ML_MODE=PREPARACION`, crear el túnel Cloudflare independiente (sin tocar `rem.lumaes.store`), definir políticas Access/MFA y reglas WAF de límite de tasa en webhooks, e ingresar personalmente credenciales privadas (`Client Secret`, `OWNER` ≥ 20 chars, clave externa de respaldo).
3. Solo después de validar `F10.2B.2B` publicada y sana, solicitar en una actividad aparte (**F10.2B.3**) la transición puntual controlada a `AUTORIZACION_PUNTUAL` con el conector de egreso separado habilitado únicamente hacia `https://api.mercadolibre.com`.
