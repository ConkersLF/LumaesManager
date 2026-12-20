# Compatibilidad de scopes y contrato OAuth · F10.2B.3A.1

## 1. Verificación contra documentación oficial vigente de Mercado Libre

Se contrastó la implementación contra las referencias oficiales:
- `https://developers.mercadolibre.com.mx/en_us/authentication-and-authorization`
- `https://developers.mercadolibre.com.mx/es_mx/primeros-pasos-in-house`

La documentación oficial muestra respuestas reales de `POST /oauth/token` cuyo campo `scope` es una cadena separada por espacios con valores como **`"offline_access read write"`** (además de combinaciones de `read`, `write`, `offline_access` en distintos órdenes según configuración de la aplicación en DevCenter).

---

## 2. Reglas de validación implementadas en `infrastructure/commercial/oauth.cjs`

Se implementó y exportó `validateOAuthScopes(rawScope)`:

1. **Tipos y formato (`scope_invalid`):**
   - Rechaza `null`, `undefined`, no cadenas o cadenas vacías.
   - Rechaza caracteres fuera de ASCII estándar de tokens (`/^[^\x00-\x1f\s]+$/`), múltiples espacios o espacios iniciales/finales no normalizables o tokens duplicados (`new Set`).
   - Cada token se valida estrictamente contra el patrón `^[a-z0-9_:-]+$`.
2. **Permisos inesperados (`scope_unexpected`):**
   - `ALLOWED_ML_SCOPES = new Set(['read', 'write', 'offline_access'])`.
   - Cualquier valor fuera de ese conjunto dispara rechazo inmediato (`scope_unexpected`) **antes** de consultar `GET /users/me` o custodiar tokens.
3. **Permisos indispensables (`scope_missing`):**
   - `REQUIRED_ML_SCOPES = ['read', 'offline_access']`.
   - Si falta `read` o `offline_access` (p. ej. solo `"read"`, `"offline_access"`, `"read write"`), se rechaza como `scope_missing`.
4. **Aceptación independiente del orden y `write` opcional:**
   - Se aceptan válidamente: `"read offline_access"`, `"offline_access read"`, `"read write offline_access"`, `"offline_access read write"`, `"write offline_access read"`, etc.
   - El campo persistido en `flows.scope` almacena exactamente la lista normalizada recibida.

---

## 3. Validación adicional de la respuesta `/oauth/token`

- **`refresh_token` obligatorio (`refresh_token_missing`):** Si falta o está vacío, el intercambio falla sin llamar a `/users/me` ni cifrar custodia (`flows.tokens` queda `NULL`).
- **`expires_in` dinámico y validado:** Se exige `Number.isInteger(payload.expires_in) && payload.expires_in > 0` (rechazando valores negativos, cero, flotantes inválidos o strings). La expiración custodiada en el sobre cifrado se calcula como `Date.now() + payload.expires_in * 1000` (sin asumir 21600 s fijos).
- **Sin reintento automático:** Ante error de validación de scopes, `refresh_token` ausente o fallo/timeout externo (`uncertain`), `oauth.cjs` jamás reintenta automáticamente el `code` de autorización de un solo uso.

---

## 4. Separación estricta: scopes concedidos por Mercado Libre vs. operaciones internas

La eventual presencia de `write` en el token emitido por Mercado Libre **no habilita en ningún caso operaciones de escritura dentro de Lumaes Manager**:
1. Durante `F10.2B.3B`, `egress.cjs` permite exclusivamente `POST /oauth/token` (`authorization_code`) y `GET /users/me` (con presupuesto `1` y `1` por ventana). Toda ruta `/messages`, `/orders`, `/items`, etc. recibe `403 route_denied`.
2. `ML_MODE=AUTORIZACION_PUNTUAL` solo autoriza intercambio/identidad OAuth en el contenedor `api`; no habilita sincronización comercial ni agentes `F13`.
3. `apps/api/src/market` permanece bloqueado/aislado en modo comercial de cuarentena (`market_disabled`), y ningún rol SQL (`oauth`, `panel`, `intake`, `audit`, `archive`, `egress_mediator`) dispara llamadas salientes de escritura.
4. Si en el futuro el propietario observa `scope_unexpected` en UI/auditoría: el flujo queda en estado seguro sin custodia local (`rejected`), pudiendo cerrar normalmente con `CloseAuthWindow` (`PREPARACION`), revisar el campo `block_reason`/`reason` sin exponer tokens y auditar la configuración de la app `1932960715884204` en DevCenter sin perder mensajes recibidos.

---

## 5. Cobertura de pruebas verificada

- `apps/api/test/commercial-environment.test.ts` (bloque `F10.2B.3A.1`):
  - Scopes permutados (`read offline_access`, `offline_access read`, `offline_access read write`, `write offline_access read`).
  - Rechazo determinista de faltantes (`read`, `offline_access`), desconocidos (`write` solo, `admin`), duplicados (`read read offline_access`) y formatos con control chars / espacios inválidos.
  - Rechazo ante `refresh_token` ausente sin llamar `/users/me`.
  - Cálculo exacto de `expires` con valores variables válidos (p. ej. `expires_in: 1800` vs `21600`).
- Prueba Docker en vivo (`b3a1synth`, `oauth-real-and-panel` + `b3a1rec` `verify-rehydrated`):
  - Respuesta sintética con `"scope": "offline_access read write"` custodiada, rehidratada y verificada intacta (`assert.equal(h.scope, 'offline_access read write')`).
