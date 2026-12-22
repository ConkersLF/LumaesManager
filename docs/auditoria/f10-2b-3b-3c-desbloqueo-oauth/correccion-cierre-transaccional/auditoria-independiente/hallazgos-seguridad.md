# Hallazgos de seguridad, riesgos residuales y limitaciones (`Sección 28`)

No se modificó funcionalmente ningún archivo comercial durante esta auditoría. Cada hallazgo se clasifica distinguiendo defectos reproducidos, deriva documental/operativa y limitaciones aceptables.

## 1. Registro detallado de hallazgos

### `HALLAZGO-CT-01` · Sobrescritura de `close_reason='flow:'` por `'ttl_expired'` en expiración intermedia *(Defecto reproducido — Gravedad: Media)*
- **Archivo y línea:** [`infrastructure/commercial/guard_v3.sql:48`](../../../../../infrastructure/commercial/guard_v3.sql#L48) (`UPDATE public.auth_windows SET status='expired', closed_at=now(), close_reason='ttl_expired' WHERE window_id=wid AND status='active'`) y [`infrastructure/commercial/admin.cjs:184`](../../../../../infrastructure/commercial/admin.cjs#L184) (barrido previo en `open-auth`). Adicionalmente [`admin.cjs:61`](../../../../../infrastructure/commercial/admin.cjs#L61) usa `aw.close_reason NOT LIKE 'flow:%'`, que ante un eventual `NULL` evalúa como `UNRESOLVED`.
- **Evidencia y reproducción (`T12_2b`, `T12_3` en PostgreSQL 18 real `lc3probe01`):** Si una ventana reclamada (`close_reason='flow:<state>'`) vence entre `POST /oauth/token` (`token_calls=1`) y `GET /users/me`, `consume_egress_call('users_me')` devuelve `block_reason='grant_expired'` y sobrescribe `close_reason` a `'ttl_expired'`. `flows.status` pasa a `'uncertain'`, el `LEFT JOIN` por `'flow:'||f.state` se rompe y `admin.cjs close-auth` reporta `result='UNRESOLVED'` con `uncertainFlows=1`, `unreconciledTokenWindows=1` y `state='UNCERTAIN_REQUIRES_REVIEW'`. En `T12_2b` (vencimiento tras reclamo antes de `token_calls=1`), `winResult='UNUSED'`, pero `counts.uncertain=1` igualmente retiene `UNCERTAIN_REQUIRES_REVIEW`.
- **Impacto:** **Nunca** permite un cierre limpio falso (`CLOSED_AND_RECONCILED`) ni reasigna la reserva a otro flujo; sin embargo, destruye la llave de enlace durable `flow:<state>`, obligando a conciliación manual en `flows`, `auth_windows` y `api_audit` durante esa ventana estrecha.
- **Propuesta de corrección:** Guardar el enlace del flujo en una columna dedicada (`flow_state` o preservar `COALESCE(close_reason,'ttl_expired')` sin sobrescribir prefijo `flow:`, ajustando `admin.cjs:61` para `close_reason IS NULL OR close_reason NOT LIKE 'flow:%'` en ventanas cerradas).
- **¿Bloquea recuperación operativa?** **No.**
- **¿Bloquea futuro 3er consentimiento?** **No técnicamente** (fail-closed conservado), aunque es recomendable corregir antes de futuras ventanas externas o documentar conciliación manual ante expiración en vuelo.

---

### `HALLAZGO-CT-02` · Bloqueo `UNRESOLVED` ante rechazo determinístico previo al canje tras el reclamo CTE *(Defecto reproducido — Gravedad: Media)*
- **Archivo y línea:** [`infrastructure/commercial/oauth.cjs:279,503`](../../../../../infrastructure/commercial/oauth.cjs#L503) y [`infrastructure/commercial/admin.cjs:61,64`](../../../../../infrastructure/commercial/admin.cjs#L61-L64).
- **Evidencia y reproducción (`T13_2` en PostgreSQL 18 real y `oauth-close-audit-3c.test.ts`):** Tras reclamar la ventana (`close_reason='flow:<state>'`), si `verifyPolicySymmetry()` (`oauth.cjs:332`) o `open(b.pkce)` rechaza **antes** de ejecutar `oauth_exchange` (`token_calls=0, me_calls=0`), `oauth.cjs:503` coloca `auth_windows.status='consumed'` preservando `close_reason='flow:<state>'`, mientras `flows.status='rejected'`. Luego `admin.cjs:61` excluye `close_reason LIKE 'flow:%'` de `'UNUSED'` y `admin.cjs:64` exige `aw.token_calls=1` para `'REJECTED'`, clasificando la ventana como **`result='UNRESOLVED'`** (`unreconciledTokenWindows=0`, `pendingReconciliation=true`, **`UNCERTAIN_REQUIRES_REVIEW`**).
- **Impacto:** Falla cerrado de forma segura (cero tokens y cero llamadas externas), pero bloquea `CloseAuthWindow`/`EgressDown`/`OpenAuthWindow` hasta inspección manual en SQL aunque no haya existido egreso externo.
- **Propuesta de corrección:** En `admin.cjs:64`, permitir `REJECTED` cuando `aw.token_calls IN (0,1) AND f.status='rejected' AND f.tokens IS NULL` (o registrar `token_calls=0` con estado `'closed'` en `oauth.cjs:503`).
- **¿Bloquea recuperación operativa?** **No.**
- **¿Bloquea futuro 3er consentimiento?** **No** (solo bloquea cierre administrativo limpio en el caso raro de deriva de política entre `begin` y `finish`).

---

### `HALLAZGO-CT-03` · Deriva documental/validación en scripts auxiliares de respaldo y aprovisionamiento *(Deriva operativa — Gravedad: Baja–Media)*
- **Archivo y línea:** [`scripts/commercial-backup.ps1:70`](../../../../../scripts/commercial-backup.ps1#L70), [`scripts/commercial-provision.ps1:73`](../../../../../scripts/commercial-provision.ps1#L73) y mensajes de error en [`scripts/commercial-control.ps1:80,83`](../../../../../scripts/commercial-control.ps1#L80-L83).
- **Evidencia:** `commercial-control.ps1:125` bloquea cualquier acción operativa que no utilice exactamente `lumaescommercial:3c-close-01`, pero `commercial-backup.ps1` y `commercial-provision.ps1` aún aceptan `compose.commercial.identity-3c.yaml` (`lumaescommercial:3c-identity-remediacion-02`) si no existen contenedores `:3c-close-01` previos (situación actual de `lumaescommercial`, detenido en `:2a`), y los mensajes de error en los tres scripts mencionan `identity-3c.yaml`.
- **Impacto:** Siguiendo `guia-operativa-corregida.md` (`compose.commercial.close-3c.yaml`), el riesgo queda mitigado; omitir `close-3c.yaml` en `Up` aborta inmediatamente en `commercial-control.ps1:125`.
- **Propuesta de corrección:** Alinear textos de ayuda y exigir `3c-close-01` en `Backup`/`Provision` al preparar promoción, además de validar el digest `sha256:05f0b7d4...` antes de levantar servicios.
- **¿Bloquea recuperación operativa / 3er consentimiento?** **No** (sujeto a seguir `guia-operativa-corregida.md`).

---

### `HALLAZGO-CT-04` · Alcance del timeout real vs latencia sintética de `26 s` y acumulación de redes en `run-close-3c.ps1` *(Limitación de diseño/arnés — Gravedad: Baja)*
- **Archivo y línea:** [`infrastructure/commercial/egress.cjs:425,467`](../../../../../infrastructure/commercial/egress.cjs#L425), [`infrastructure/commercial/server.cjs:159,661`](../../../../../infrastructure/commercial/server.cjs#L159), [`scripts/run-close-3c.ps1:174-181`](../../../../../scripts/run-close-3c.ps1).
- **Evidencia:** `egress.cjs` aplica timeout TLS de `3000`/`3500` ms hacia el proveedor y `server.cjs` usa `8000` ms hacia Egress (`18500` ms Proxy→API), mientras el caso de `26 s` en `run-close-3c.ps1` simula latencia inyectada en transporte sin pasar por la socket HTTP hacia Mercado Libre. Además, `run-close-3c.ps1` detiene contenedores con `compose stop` sin retirar la red bridge virtual, saturando las `31` subredes por defecto de Docker tras múltiples corridas (`all predefined address pools have been fully subnetted`).
- **Propuesta / Mitigación:** Diferencia documentada sin cambios funcionales necesarios; para futuras ejecuciones en serie de `run-close-3c.ps1`, retirar redes puente virtuales `lc3*_lab` antiguas detenidas sin borrar volúmenes ni tocar entornos reales.
- **¿Bloquea recuperación operativa / 3er consentimiento?** **No.**

## 2. Riesgos residuales aceptables

1. **Exclusión administrativa local (`Mutex` Windows):** `Global\LumaesControl_<ProjectName>` impide carreras entre instancias simultáneas de `commercial-control.ps1` en el mismo host Windows, pero no bloquea comandos `docker compose` manuales ejecutados fuera del controlador ni concurrencia directa con `commercial-backup.ps1` / `commercial-provision.ps1`.
2. **Paridad por etiqueta en script:** `Assert-ControlCompositionParity` valida nombre de etiqueta (`lumaescommercial:3c-close-01`), por lo que la correspondencia con el SHA-256 `05f0b7...` debe comprobarse manualmente al promover (ya verificada en esta auditoría).
3. **Resolución manual ante `UNRESOLVED`/`UNCERTAIN`:** ante caída real tras consumo de `/oauth/token` o expiración intermedia (`CT-01`), no existe automatización que desbloquee la ventana: la guía exige conciliación humana de auditoría y revocación externa.
4. **Causa histórica de `Exited (255)` en `lumaescommercial`:** la detención simultánea previa del `2026-12-21T14:22:44Z` sigue sin causa acreditada hasta recuperar PostgreSQL en vivo bajo autorización expresa.
