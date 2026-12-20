# Incidencias registradas en `F10.2B.3B.3`

## Incidencia 1 (Bloqueante / Alta): Rechazo local de scopes `scope_unexpected` tras HTTP 200 real (`length: 375`)

- **Hora (UTC):** `2026-12-18T03:43:21.146Z` (canje externo previo en `03:43:21.104Z`, `387 ms`).
- **Componente afectado:** `validateOAuthScopes` en [oauth.cjs](../../../infrastructure/commercial/oauth.cjs#L30-L47) (desplegado en `lumaescommercial:f10-2b-3b-2a`).
- **Síntoma UI y log saneado:**
  - Navegador: `Error · Autorización rechazada o incierta (Permisos OAuth inesperados devueltos por Mercado Libre).`
  - Contenedor `api`: `{"event":"oauth_scope","reason":"scope_unexpected","length":375}`.
- **Comportamiento verificado:**
  - `POST /oauth/token` con PKCE `S256` y `Client Secret` fue aceptado externamente con HTTP `200` (`duration_ms = 387` en `egress_mediator`).
  - La cadena `scope` de `375` caracteres superó validación de tipo, longitud (`<= 2048`), conjunto ASCII RFC 6749 §3.3 y no vacuidad, fallando exclusivamente en la lista cerrada `ALLOWED_ML_SCOPES = Set(['read', 'write', 'offline_access'])`.
  - El flujo abortó de forma segura antes de llamar `GET /users/me`, limpió `code` y `verifier`, marcó `flows.status = 'rejected'`, `reason = 'scope_unexpected'` y cerró `auth_windows` como `consumed` (`close_reason = 'exchange_scope_unexpected'`, `token_calls = 1`, `me_calls = 0`).
- **Análisis de causa raíz (distinguiendo hechos de inferencia):**
  - **Observado:** Mercado Libre emitió un string `scope` ASCII válido de `375` caracteres que contiene al menos un token no incluido en `{'read', 'write', 'offline_access'}`.
  - **Inferido:** Una longitud de `375` caracteres supera ampliamente los ~25 caracteres de `offline_access read write` y coincide con los permisos granulares URN modernos de Mercado Libre (`urn:ml:mktp:...` / `urn:global:admin:...`) derivados de los permisos funcionales aprobados en DevCenter para la aplicación `1932960715884204` ([permisos-funcionales.md](../f10-2b-2-preparacion-infraestructura-comercial/permisos-funcionales.md)). Los tokens desconocidos concretos no se observan ni almacenan por política de redacción.
- **Estado y contención:** Detenido conforme a las Secciones 27 y 28 sin tercer intento y sin modificar código. Candidato obligatorio a **revisión independiente y remediación por Codex** antes de reautorizar.

## Observación operativa menor (Informativa): Banner histórico en el panel `OWNER`

- Al abrir el panel antes de iniciar el segundo flujo, [server.cjs](../../../infrastructure/commercial/server.cjs#L105-L109) mostró la tarjeta descriptiva del último registro histórico de `flows` (`rejected` del intento 1) junto al botón habilitado **`Autorizar puntual`**. No impidió iniciar el segundo flujo ni creó conflictos, pero conviene tenerlo en cuenta en la guía del propietario (o documentarlo visualmente) para evitar confusión operativa.
