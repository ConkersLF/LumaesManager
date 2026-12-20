# F10.2B.3B.2 · Incidencias detectadas y análisis de causa raíz

---

## Incidencia 1 (BLOQUEANTE) · Rechazo local `scope_invalid` tras respuesta `HTTP 200` real en `POST /oauth/token`

- **Manifestación en UI (`manager.lumaes.store/integracion/mercadolibre`):**
  `Error · Autorización rechazada o incierta (Formato o valores inválidos en scope devuelto por Mercado Libre).`
- **Evidencia observada:**
  - `public.api_audit` id `1`: `operation='oauth_exchange'`, `component='egress_mediator'`, `method='POST'`, `normalized_path='/oauth/token'`, **`http_status=200`**, `block_reason=null`, `duration_ms=445`, `at='2026-12-18T03:03:19.320Z'`.
  - `public.flows`: `status='rejected'`, `reason='scope_invalid'`, `scope=null`, `has_identity=false`, `has_tokens=false`.
  - `public.auth_windows`: `status='consumed'`, `token_calls=1`, `me_calls=0`, `close_reason='exchange_scope_invalid'`.
- **Causa raíz acreditada en código ([oauth.cjs](file:///D:/Desarrollo/LumaesManager/infrastructure/commercial/oauth.cjs#L33-L49)):**
  ```javascript
  function validateOAuthScopes(rawScope) {
    if (typeof rawScope !== 'string' || !/^[a-z_]+(?: [a-z_]+)*$/.test(rawScope)) {
      return { ok: false, reason: 'scope_invalid', scopes: [] };
    }
    const parts = rawScope.split(' ');
    const unique = new Set(parts);
    if (unique.size !== parts.length) {
      return { ok: false, reason: 'scope_invalid', scopes: [] };
    }
  ```
  Esta validación agrupa bajo el mismo código opaco `scope_invalid` (y sin registrar metadato estructural seguro del formato observado) múltiples condiciones posibles en respuestas reales de Mercado Libre:
  1. Espacios al inicio/final (ej. trailing space `"read write offline_access "`) o doble espacio interno.
  2. Cadena vacía `""` u omisión del campo `scope` (`undefined`).
  3. Caracteres válidos en formatos OAuth distintos de `[a-z_]` (como `-`, `.`, `:`, dígitos o mayúsculas, p. ej. comparando con [connection.ts:60](file:///D:/Desarrollo/LumaesManager/apps/api/src/market/connection.ts#L60) que usa `/^[-\w.:]+(?: +[-\w.:]+)*$/`) — los cuales en `oauth.cjs` devuelven `scope_invalid` en vez de `scope_unexpected`.
  4. Tokens duplicados en la cadena devuelta por el proveedor.
  *(Por diseño de privacidad, el cuerpo JSON de `/oauth/token` no se registra en logs, por lo que no puede leerse retroactivamente la cadena exacta recibida en este intento sin una actualización segura).*
- **Acciones tomadas en caliente:** Se respetaron estrictamente las secciones 26 y 27: no se reintentó el código, no se modificó código en caliente durante `F10.2B.3B.2`, se capturaron evidencias antes de cerrar, se ejecutó `CloseAuthWindow` -> `PREPARACION` y `EgressDown`.
- **Remediación recomendada para revisión independiente por Codex:**
  1. Tolerar normalización de espacios (`.trim()`, separación `/\s+/`) y deduplicación segura en `validateOAuthScopes`, verificar qué tokens reales emite Mercado Libre para la app `1932960715884204` o permitir caracteres OAuth seguros (`[\w.:-]+`) antes de validar contra la lista autorizada (`scope_unexpected` / `scope_missing` / `scope_empty`), manteniendo intacta la regla de que `write` nunca habilita escrituras internas.
  2. Registrar de forma saneada (sin tokens ni secretos) únicamente diagnósticos acotados si ocurre rechazo (p. ej. código específico como `scope_omitted` / `scope_empty` / `scope_unexpected`, longitud/conteo) para distinguir de inmediato la causa sin re-ejecutar a ciegas.

---

## Incidencia 2 (MEDIA — Observabilidad) · Doble registro en `public.api_audit` por una sola llamada saliente

- **Evidencia observada:** Una sola llamada real (`token_calls=1`) dejó **dos** filas en `public.api_audit` (`id=1` en `component='egress_mediator'` `445 ms` y `id=2` en `component='oauth'` `461 ms`, mismo `correlation_id='BatGSxWAC9adBhmbZrRwARlz'`).
- **Causa raíz:** `coordinator()` en [oauth.cjs:76](file:///D:/Desarrollo/LumaesManager/infrastructure/commercial/oauth.cjs#L76) crea un `createMediator` con `db` en el contenedor `api`, aunque su `transport` apunta por mTLS al proceso remoto `egress`, el cual ejecuta un segundo `createMediator` contra la misma BD.
- **Impacto:** No afecta el presupuesto SQL (`auth_windows.token_calls=1`), pero duplica filas de éxito en `public.api_audit` respecto a la conciliación esperada de 1 fila por llamada externa real.
- **Candidato a Codex:** Evitar escritura redundante en `api_audit` desde el coordinador cuando `transport` delega en el mediador remoto `egress`.
