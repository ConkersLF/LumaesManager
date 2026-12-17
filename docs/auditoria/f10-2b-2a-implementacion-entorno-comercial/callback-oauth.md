# F10.2B.2A · Callback OAuth

Implementado en `callbackRequest` y `coordinator.returned` de [oauth.cjs](file:///D:/Desarrollo/LumaesManager/infrastructure/commercial/oauth.cjs) para `GET https://api.lumaes.store/auth/mercadolibre/callback`.

## Validaciones aplicadas

1. **Estado cerrado en preparación:** cuando `service` es `null` (comportamiento fijo en `ML_MODE=PREPARACION`), `api` responde `403` sin tocar Redis ni PostgreSQL.
2. **Parámetros estrictos:** exige exactamente `params.size === 2`, un único `state` (`^[\w-]{43}$`) y exactamente un `code` (`^[\w.-]{1,2048}$`) o `error` (`^[a-z0-9_.-]{1,64}$`), rechazando parámetros repetidos, ausentes o `code`+`error` simultáneos.
3. **Cookie de flujo (`__Host-flow`):** exige una única cookie `__Host-flow` válida (`Secure; HttpOnly; SameSite=Lax; Path=/; Max-Age=120`) coincidente con `browser_hash`.
4. **Consumo único atómico:** lee y elimina `flow:<hash(state)>` en Redis (`del === 1`) y ejecuta `UPDATE flows ... WHERE state=$1 AND browser_hash=$2 AND status='pending'` ligado a `permissions` vigente, `expires > now()` y `generation` activa sin `STOP`.
5. **Retorno limpio y sin fugas:** responde `303` hacia `https://manager.lumaes.store/integracion/mercadolibre` (sin parámetros de consulta), expira `__Host-flow` (`Max-Age=0`) y fija `cache-control: no-store` y `referrer-policy: no-referrer`, sin registrar `query` ni cookies en logs.

## Nota de arquitectura sobre `__Host-flow` entre subdominios

Al restringir `api.lumaes.store` en `proxy` y `tunnel.yml` exclusivamente a `GET /auth/mercadolibre/callback` y `POST /webhooks/mercadolibre`, una cookie `__Host-flow` emitida en `manager.lumaes.store` no se envía a `api.lumaes.store`. En `F10.2B.2B`/`F10.2B.3` se deberá decidir entre habilitar un paso intermedio `/auth/mercadolibre/prepare` en `api` (como en F10.2A.2) o validar `browser_hash` exclusivamente en el `POST` de confirmación sobre `manager` manteniendo consumo único de `state` en `callback`.
