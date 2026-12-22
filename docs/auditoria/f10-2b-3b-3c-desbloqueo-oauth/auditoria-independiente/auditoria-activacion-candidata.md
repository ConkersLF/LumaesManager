# Auditoría de activación candidata (`LUMAES_IDENTITY_REVIEW=candidate-3c`)

## Matriz de comportamiento comprobado (Sección 9)

La excepción candidata está controlada exclusivamente por `process.env.LUMAES_IDENTITY_REVIEW === 'candidate-3c'` dentro de [`scope-policy.cjs:174`](../../../../infrastructure/commercial/scope-policy.cjs#L174) y consultada independientemente por `api` (`oauth.cjs:304`) y `egress` (`egress.cjs:470`).

| Estado de `LUMAES_IDENTITY_REVIEW` | Decisión en `api` | Decisión en `egress` | Resultado efectivo | Evidencia / Riesgo residual |
| :--- | :--- | :--- | :--- | :--- |
| **Ausente / `""` / `"true"` / `"candidate-3b"` / `"CANDIDATE-3C"` / `"candidate-3c "`** | `validateOAuthScopes()` (`scope_unexpected`) | `validateOAuthScopes()` (no vincula token) | `rejected` (`scope_unexpected`), `0` `/users/me`, `0` tokens. | Verificado en [`oauth-candidate-audit-3c.test.ts`](../../../../apps/api/test/oauth-candidate-audit-3c.test.ts) Test 1. |
| **Solo en `api` (`egress` ausente o distinto)** | `identityScope` acepta URN ML | `identityScope` rechaza silenciosamente en `egress.cjs:470-485` y NO guarda `boundTokens` | `POST /oauth/token` HTTP 200 al proveedor; `/users/me` bloqueado con **`token_binding_mismatch`** (`me_calls=0`); `flows` termina **`uncertain` con `scope=NULL`**. | **Defecto operativo [`HALLAZGO-02`](hallazgos-seguridad.md):** falla cerrado sin custodiar tokens, pero consume ventana única y destruye diagnóstico. |
| **Solo en `egress` (`api` ausente o distinto)** | `validateOAuthScopes()` rechaza `scope_unexpected` | `boundTokens` registra entrada efímera (60 s máx.), inalcanzable sin nueva llamada válida de `api` | `rejected` (`scope_unexpected`), diagnóstico cifrado guardado en `flows.scope`, `0` `/users/me`, `0` tokens. | Falla cerrado limpiamente. |
| **Válido (`candidate-3c`) en ambos servicios** | Acepta URN `ml` elegibles con `restricted: true` | Valida `identityScope`, vincula bearer por `correlationId` + `windowId` | Flujo 1+1 completo; custodia en `held` con `capabilities=[]`. | Verificado en Vitest y multi-contenedor mTLS. |
| **Recreación parcial de `api` o `egress` (configuración anterior)** | Comportamiento anterior heredado sin alerta en arranque | Sin verificación mutua de manifiesto ni healthcheck cruzado | Deriva silenciosa equivalente a filas 2 o 3 hasta consumir o rechazar la ventana real. | [`scripts/commercial-control.ps1`](../../../../scripts/commercial-control.ps1#L138) hace `--force-recreate` sin validar paridad de `LUMAES_IDENTITY_REVIEW`. |

## Aislamiento operativo frente a endpoints y agentes

Se comprobó mediante pruebas y revisión de `egress.cjs:71-192` que `LUMAES_IDENTITY_REVIEW=candidate-3c` **únicamente** habilita `identityScope()` cuando `enforceWindowDb` o `oauth.cjs` evalúan el `scope` recibido en `/oauth/token`:
- **Nunca** habilita `refresh_token` (`refresh_blocked`).
- **Nunca** habilita ventas, envíos, productos, mensajería, facturación, publicidad, pagos ni agentes `F13` (`route_denied`).
- **Nunca** proviene del HTTP request ni del overlay de imagen [`compose.commercial.identity-3c.yaml`](../../../../infrastructure/docker/compose.commercial.identity-3c.yaml).
