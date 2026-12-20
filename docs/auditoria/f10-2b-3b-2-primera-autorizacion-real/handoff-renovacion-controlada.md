# F10.2B.3B.2 · Handoff previo a remediación y renovación controlada

**Estado actual:** **F10.2B.3B.2 DETENIDA antes de completar vinculación real (`held = 0`).**  
No avanzar a renovación controlada (`F10.2B.4`) ni a `F13.3` hasta cerrar la remediación OAuth y obtener una primera autorización real exitosa con custodia `held = 1` validada.

---

## 1. Lo que ya quedó desplegado/aprovisionado y debe conservarse intacto

- `Client Secret` real instalado privadamente en `lumaescommercial_apikey` (`CLIENT_SECRET_OK`, probado `HTTP 200` remoto en Mercado Libre).
- Credenciales mTLS, `guard_v3.sql` (`auth_windows`, `api_audit`, `consume_egress_call`) y rol `egress_mediator` en `lumaescommercial_egresskey` y PostgreSQL (`EGRESS_FILES_OK`).
- Los 5 servicios base (`postgres`, `redis`, `receiver`, `proxy`, `connector`) continúan intactos sin reinicio desde sus arranques previos; `api` y `web` operan sanos en `ML_MODE=PREPARACION` con `0` puertos publicados al host.
- **NO** repetir `Provision`, **NO** regenerar claves, **NO** sobrescribir `/keys/api/client` salvo indicación expresa posterior, **NO** eliminar volúmenes.

---

## 2. Secuencia obligatoria antes de abrir una nueva ventana OAuth real

1. **Acción del propietario en Mercado Libre:** Entrar privadamente con su cuenta vendedora en **Mercado Libre México → Mi cuenta → Seguridad → Aplicaciones conectadas** y revocar el permiso previo otorgado a **`Lumaes Manager` (`1932960715884204`)** durante el intento del `2026-12-18T03:02Z` (que obtuvo `HTTP 200` externo sin quedar guardado localmente).
2. **Intervención de código + revisión independiente por Codex (turno separado autorizado):**
   - Corregir `validateOAuthScopes` en `infrastructure/commercial/oauth.cjs` (normalización de espacios/formatos válidos y códigos diagnósticos diferenciados para `scope_invalid` / `scope_empty` / `scope_unexpected`, manteniendo prohibición interna de escritura ante `write`).
   - Corregir doble inserción `oauth` + `egress_mediator` en `public.api_audit`.
   - Reconstruir `lumaescommercial:2a` y reejecutar regresión completa tras las modificaciones funcionales, sometiendo los cambios críticos a **Codex**.
3. **Nuevo intento autorizado de primera vinculación (`F10.2B.3B.3` / reanudación de `3B.2`):**
   - Actualizar selectivamente `api` y `web` sobre la nueva imagen validada sin tocar `postgres`, `redis`, `receiver`, `proxy` ni `connector`.
   - Iniciar `EgressUp`, abrir `OpenAuthWindow`, completar flujo humano en navegador hasta confirmar `held = 1`, `matches = true`, `token_calls = 1`, `me_calls = 1`, ejecutar `CloseAuthWindow`, `EgressDown`, conciliar `public.api_audit` (`at`) y generar/verificar el respaldo cifrado post-OAuth con copia en Drive.
