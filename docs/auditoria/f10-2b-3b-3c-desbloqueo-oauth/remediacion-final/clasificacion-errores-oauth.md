# Clasificación determinística de errores OAuth (`HALLAZGO-03`)

## 1. Diagnóstico del defecto anterior

En `infrastructure/commercial/oauth.cjs`, diversas fallas determinísticas sobre una respuesta HTTP 200 JSON ya recibida desde el proveedor externo (especialmente `token.user_id !== b.seller`, formato inválido de `access_token`, `access_token === refresh_token`, `token_type !== 'bearer'`, `expires_in` fuera de rango `1..86400`, o JSON duplicado/malformado) lanzaban excepciones genéricas capturadas como `outcome = 'uncertain'`, `reason = 'uncertain'` y `flows.scope = NULL`, además de mantener comprobaciones duplicadas inalcanzables en `/users/me`.

## 2. Correcciones aplicadas en `oauth.cjs` y `admin.cjs`

| Condición observada en respuesta HTTP 200 recibida | `outcome` | `reason` registrado | Diagnóstico cifrado `flows.scope` |
| :--- | :--- | :--- | :--- |
| Simetría asimétrica/inválida previa a canje | `rejected` | `policy_mismatch` / `policy_config_invalid` / `policy_sync_required` | `NULL` (no hubo respuesta ML) |
| JSON HTTP 200 con claves duplicadas o sintaxis inválida (`/oauth/token` o `/users/me`) | `rejected` | `response_invalid` | Conservado si ocurrió tras recibir `token.scope` válido en `/users/me` |
| `scope` inválido o no elegible | `rejected` | `scopeCheck.reason` | Conservado cifrado para `scope_unexpected` y `scope_missing` |
| `refresh_token` ausente o fuera de `[!-~]{1,4096}` | `rejected` | `refresh_token_missing` | Conservado vía `trySealDiagnostic(token)` |
| `access_token` inválido, igual a `refresh_token`, `token_type !== 'bearer'`, `expires_in` inválido (`<=0`, `>86400`, no entero seguro) | `rejected` | `token_invalid` | Conservado vía `trySealDiagnostic(token)` |
| `token.user_id` o `me.id` ausente o fuera de `/^[1-9]\d{0,19}$/` | `rejected` | `identity_missing` | Conservado vía `trySealDiagnostic(token)` |
| `token.user_id !== b.seller` o `me.id !== b.seller` | `rejected` | `identity_mismatch` | Conservado vía `trySealDiagnostic(token)` |
| Ventana `expires` vencida antes o durante verificación | `rejected` | `token_expired` | Conservado vía `trySealDiagnostic(token)` |
| Error de transporte, timeout, HTTP 4xx/5xx/no-JSON, fallo DB o `STOP` | `uncertain` (o `revoked` tras `STOP`) | `'uncertain'` / `'stop'` | Sin cambios; **cero reintentos** |

- **Limpieza de ramas inalcanzables:** Ya validado `typeof token.user_id === 'string' && token.user_id === b.seller && /^[1-9]\d{0,19}$/.test(token.user_id)` tras `POST /oauth/token`, la comprobación posterior de `/users/me` verifica únicamente `me.id` y su igualdad con `b.seller` (eliminando ramas muertas sobre `token.user_id`).
- **Actualización de rotación y lectura diagnóstica:** `admin.cjs rekey` dejó de restringir el recifrado a `('scope_unexpected','scope_missing')` para cubrir todo `flows` con `status='rejected' AND scope IS NOT NULL` vigente (`7` días); `scope-review.cjs` (`SCOPE_REJECTION_REASONS`) y `server.cjs` (`ERROR_LABELS`) incluyen las nuevas razones determinísticas.

## 3. Distinción operativa mantenida

Que la respuesta local se marque `rejected` **no implica inexistencia de autorización en el servidor de Mercado Libre** si `/oauth/token` devolvió HTTP 200 (por ejemplo, ante `identity_mismatch` o `scope_unexpected`). Por ello no existen reintentos, el mediador consume igualmente el presupuesto de esa llamada externa y ninguna credencial rechazada ingresa a custodia (`tokens = NULL`).
