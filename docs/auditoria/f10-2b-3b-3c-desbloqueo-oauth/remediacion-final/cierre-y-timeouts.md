# Conciliación de cierre y presupuestos de timeouts (`HALLAZGO-07` y `HALLAZGO-08`)

## 1. Cierre conciliado sin `EmergencyStop` automático (`HALLAZGO-07`)

Se conserva intacta la separación arquitectónica entre cierre normal (`CloseAuthWindow`: regresa a `PREPARACION` conservando `generation` y flujos `held`) y corte de emergencia (`STOP`: incrementa `generation`, pone `stopped=true` y revoca custodia/sesiones).

- **Conteo explícito en [`admin.cjs close-auth`](../../../../infrastructure/commercial/admin.cjs):** Antes de emitir su respuesta JSON:
  1. Cierra ventanas activas (`auth_windows`) marcando `'consumed'` si `token_calls > 0` o `'closed'` en caso contrario.
  2. Revoca flujos `pending`/`returned` y pasa a `'uncertain'` únicamente flujos `exchanging` estancados (`updated < now() - interval '30 seconds'`).
  3. Calcula y reporta `heldFlows`, `inFlightExchanging` (`exchanging` dentro de la ventana viva `< 30 s`), `uncertainFlows`, `unreconciledTokenWindows` (`token_calls > 0` sin `held` en esa generación) y `pendingReconciliation = inFlightExchanging > 0 || unreconciledTokenWindows > 0`.
  4. Si `pendingReconciliation` es `true`, inserta una traza diagnóstica explícita en `journal` usando la categoría permitida por `guard_v3.sql` (`category = 'auth_closed'`, `reason = 'pending_reconcile:in_flight=...;uncertain=...;unreconciled=...'`).
- **Espera acotada en [`commercial-control.ps1 CloseAuthWindow`](../../../../scripts/commercial-control.ps1):** Si `inFlightExchanging > 0`, sondea como máximo `5` veces cada `2` segundos (`10` s acotados, sin espera indefinida) antes de recrear servicios en `ML_MODE=PREPARACION`. Si persiste `pendingReconciliation`, emite advertencia operativa con los contadores exactos **sin invocar `EmergencyStop`**.

## 2. Presupuestos de timeouts de extremo a extremo (`HALLAZGO-08`)

El valor previo de `4500` ms en `createMediatedTransport` (`server.cjs`) era inferior a la suma posible de ida HTTPS externa (`deadline: 3500` ms) + hasta dos consultas PostgreSQL en el mediador (`SELECT`/`consume_egress_call` y `INSERT api_audit`, cada una acotada con `statement_timeout: 2000` ms en `common.cjs`).

| Salto / Recurso | Anterior | Valor remediado | Justificación de coherencia |
| :--- | :--- | :--- | :--- |
| Pool PostgreSQL (`common.cjs:db`) | `connectionTimeout: 1200` / `statement_timeout: 2000` | `1200` / `2000` ms | Protege contra bloqueos largos manteniendo margen bajo SQL |
| Socket / deadline externo ML (`egress.cjs`) | `3000` / `3500` ms | `3000` / `3500` ms | Cotas estrictas de comunicación hacia Mercado Libre |
| Sonda mTLS `/__policy_status` (`server.cjs`) | N/A | `2500` ms | Operación local sin red externa ni SQL pesado |
| Transporte mTLS API → Egress por llamada (`createMediatedTransport`) | `4500` ms | **`8000` ms** | Cubre `3500` ms externos + latencia PG dentro de `egress` (`statement_timeout: 2000`) + margen TLS, estricto `< requestTimeout: 10000` ms del servidor `egress` y `<< 60000` ms de `boundTokens` |
| Llamada interna Web → API (`callApiInternal`) | `4000` ms | **`17000` ms** | `/internal/oauth/confirm` encadena hasta `2` llamadas secuenciales a `egress` (`2 × 8000 = 16000` ms máximo) + `UPDATE flows` |
| Proxy → Web/API (`server.cjs`) | `4000` ms | **`18500` ms** | Absorbe `callApiInternal` (`17000` ms) + renderizado de panel sin corte prematuro `503` |
| Servidores HTTPS `proxy`/`web`/`api`/`receiver` (`tlsOptions`) | `requestTimeout: 10000`, `headersTimeout: 8000` | **`20000` / `10000` ms** | Superior al proxy (`18500` ms) pero muy inferior a la ventana `flows` (`120` s) |

- **Verificación:** Tanto en Vitest (`4700` ms de latencia sintética mTLS por `createMediatedTransport`, `attempt=1` sin reintento) como en laboratorio Docker multi-contenedor (`CODE_LATENCY` `3400` ms sobre mTLS Docker), el flujo concluyó limpiamente dentro de los nuevos umbrales.
