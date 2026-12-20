# Validación de scopes y diagnóstico del bloqueo

## Evidencia directa observada

En `lumaescommercial-api-1` (antes de recrear contenedores) se registró exactamente la línea JSON saneada prevista por `F10.2B.3B.2A`:

```json
{"event":"oauth_scope","reason":"scope_unexpected","length":375}
```

Cero incidencias adicionales coinciden con las categorías de error: `scope_omitted = 0`, `scope_empty = 0`, `scope_invalid_type = 0`, `scope_invalid_format = 0`, `scope_too_long = 0`, `scope_duplicate = 0`, `scope_missing = 0`.

## Análisis paso a paso contra [oauth.cjs](../../../infrastructure/commercial/oauth.cjs#L30-L47)

| Comprobación en `validateOAuthScopes(token.scope)` | Resultado real sobre `token.scope` de ML | Evidencia |
|---|---|---|
| `rawScope !== undefined` | Aprobada | Sin `scope_omitted` |
| `typeof rawScope === 'string'` | Aprobada | `length` numérico (`375`) registrado |
| `rawScope.length <= 2048` | Aprobada (`375 <= 2048`) | Sin `scope_too_long` |
| RFC 6749 §3.3 ASCII `NQCHAR` + `' '` (`/[^ \x21\x23-\x5B\x5D-\x7E]/`) | Aprobada | Sin `scope_invalid_format` |
| `parts = rawScope.split(/ +/).filter(Boolean)` no vacío | Aprobada | Sin `scope_empty` |
| `parts.every(s => ALLOWED_ML_SCOPES.has(s))` donde `ALLOWED_ML_SCOPES = {'read','write','offline_access'}` | **RECHAZADA** | Log **`scope_unexpected`** (`reason = 'scope_unexpected'`) |

## Causa raíz técnica identificada

1. **Qué está demostrado por evidencia:** Mercado Libre devolvió en `POST /oauth/token` HTTP `200` una cadena `scope` válida según RFC 6749 de **375 caracteres** ASCII con espacios, que contiene al menos un token distinto de `read`, `write` y `offline_access`. El validador actual de [oauth.cjs](../../../infrastructure/commercial/oauth.cjs#L30-L47) solo acepta literalmente esas tres cadenas (`ALLOWED_ML_SCOPES`).
2. **Qué se infiere (no observado directamente por diseño de seguridad):** Por diseño deliberado, `validateOAuthScopes` ni `api` registran los tokens individuales desconocidos ni el valor bruto de `scope` (`flows.scope` permanece `null`). Sin embargo, la longitud exacta de **375 caracteres** excede en ~350 caracteres a `offline_access read write` (25 caracteres) y concuerda con el sistema actual de **scopes granulares basados en URN de Mercado Libre** (como `urn:ml:mktp:...` / `urn:global:admin:...`) derivados de los permisos funcionales aprobados en DevCenter para `Lumaes Manager` (`1932960715884204`, descritos en [permisos-funcionales.md](../f10-2b-2-preparacion-infraestructura-comercial/permisos-funcionales.md): usuarios, comunicaciones, facturación de venta y ventas/envíos, junto con `offline_access`).
3. **Por qué el primer intento (`F10.2B.3B.2`) mostró `scope_invalid`:** En la imagen anterior `lumaescommercial:2a`, cualquier token fuera del subconjunto anterior o cadena no coincidente devolvía la categoría agregada `scope_invalid`. La remediación `F10.2B.3B.2A` desagregó las causas sin ampliar `ALLOWED_ML_SCOPES` más allá de `{'read', 'write', 'offline_access'}`, permitiendo aislar con precisión que la incompatibilidad real radica en la lista cerrada de tokens permitidos frente a la respuesta de 375 caracteres de Mercado Libre.

## Regla de contención aplicada

Conforma a la Sección 20 y 27: no se imprimieron valores desconocidos, no se modificó el validador durante ni después de la ventana y se detuvo la actividad sin tercer intento hasta obtener remediación independiente de Codex.
