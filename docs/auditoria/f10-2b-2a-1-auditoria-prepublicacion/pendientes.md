# F10.2B.2A.1 · Pendientes y decisiones abiertas para el propietario

## Bloqueos deliberados mantenidos por alcance y seguridad

1. **Publicación externa (`F10.2B.2B`):** no se publicó ningún servicio, no se modificó DNS, no se creó túnel Cloudflare nuevo y `connector` permanece deshabilitado (`profiles: [future]`).
2. **Autorización OAuth real (`F10.2B.3`):** no se introdujeron `Client Secret` ni contraseña `OWNER` reales; `ML_MODE=PREPARACION` y `lab=false` bloquean `/start`, `/prepare`, `/callback`, `/confirm`, `/revoke` y todo egreso comercial.
3. **Consultas comerciales y `F13.3`:** órdenes, envíos, ítems, mensajería, marcado como leído, `missed_feeds` y agentes F13 siguen cerrados (`market_disabled` conservado).

## Decisiones pendientes exclusivamente del propietario

1. **Alternativa de servidor:** elegir entre Alternativa A (transitoria en Windows Docker Desktop actual) o Alternativa B (servidor Linux independiente dedicado, recomendada).
2. **Contenido de `demo.lumaes.store`:** definir si se mantendrá denegado en `404` hasta aprobar página estática demostrativa dedicada.
3. **Almacenamiento externo de respaldos cifrados:** definir repositorio cifrado fuera del host para copias de `operator.py backup` antes de admitir tokens reales en `F10.2B.3`.
4. **Topología final de egreso en `AUTORIZACION_PUNTUAL` (`F10.2B.3`):** autorizar despliegue del servicio contenedor `egress` (`egress.cjs`) en red dedicada entre `api` y salida HTTPS `443` pública exclusiva hacia `api.mercadolibre.com`.

## Deuda técnica menor documentada (no bloqueante para `F10.2B.2B`)

- `common.cjs` exige ejecución dentro de contenedor Linux (`process.getuid()`); las validaciones locales en Windows deben invocarse dentro del motor Linux de Docker.
- El contador en memoria de intentos `/login` por minuto en `web` (`server.cjs`) es por instancia al mantener `panel` aislado de Redis por diseño; en borde se refuerza con Cloudflare Access + MFA y limitación WAF.
- El contrato UI [MlApiConsumptionSummary](file:///D:/Desarrollo/LumaesManager/apps/web/lib/ml-integration.ts) queda listo en espera de autorización futura para construir la vista de monitor API y la convergencia gradual del panel completo (`v01`–`v18`).
