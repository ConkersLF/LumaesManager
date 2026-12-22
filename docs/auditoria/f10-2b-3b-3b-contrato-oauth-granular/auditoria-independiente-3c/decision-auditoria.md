# Decisiones formales de cierre de la auditoría independiente (`F10.2B.3B.3C`)

## 1. Decisión A — Auditoría técnica: **`APROBADA CON OBSERVACIONES`**

### Fundamento objetivo
1. **Integridad de las protecciones críticas en código vigente:** Se comprobó independientemente en código (`scope-policy.cjs`, `oauth.cjs`, `egress.cjs`, `guard_v3.sql`, `server.cjs`, `common.cjs`) y mediante `6` nuevas pruebas negativas + sonda SQL en PostgreSQL 18 + re-ejecución de `207` pruebas afectadas en `lumaaudit155` que:
   - La política comercial mantiene rechazo fail-closed (`scope_unexpected` / `scope_missing`) ante cualquier URN granular, mixta o de Mercado Pago.
   - `egress.createMediator({ enforceWindowDb: true })` impide poblar `boundTokens` ante scopes rechazados y bloquea `GET /users/me` (`token_binding_mismatch`), manteniendo cerradas `PREPARACION` (`mode_blocked`), `refresh_token` (`refresh_blocked`) y todas las rutas de negocio/F13 (`route_denied`).
   - El inventario diagnóstico cifrado `flows.scope` (`AES-256-GCM`, AAD `scopes-3a-v1`, ventana de 7 días en `scope-review.cjs` en `PREPARACION`) no puede utilizarse como autorización y permanece aislado de HTTP y de roles no administrativos.
   - No existen cambios funcionales inadvertidos en `49421b6` ni alteración de `scope-policy.cjs` (SHA-256 idéntico en repo e imagen `lumaescommercial-api-1`).
2. **Por qué se emite *"CON OBSERVACIONES"* (y no aprobación simple ni rechazo):**
   - **Documentación/reproducibilidad (`H-01`, `H-08`):** el comando PowerShell en `preparacion-3c.md:24-25` está corrupto sintácticamente y omite la dependencia POSIX al correr el archivo completo en Windows; persisten referencias `811` vs `819` en `TESTING.md` y secciones secundarias.
   - **Cobertura limitada de los 8 casos de Codex:** se limitaron a llamadas unitarias aisladas sobre `scope-policy.cjs` y dejaban sin verificar `egress.createMediator(enforceWindowDb: true)`, `scope_missing` en `oauth.cjs`, frontera `2048`/`2049`, manipulación de `v2.kid`, impacto de `rekey` y ausencia de efecto autorizador de `flows.scope` — huecos ahora demostrados con las `6` pruebas independientes en `oauth-granular-audit-3c.test.ts`.
   - **Limitaciones reales del código vigente (no bloqueantes en `PREPARACION`, corregibles bajo autorización futura):** exclusión parcial `s.includes(v)` vulnerable a fragmentos cortos de secretos (`H-02`), ceguera diagnóstica ante URNs distintas de 3 segmentos y asimetría `urn:mp:` en `summary()` (`H-03`), `rekey` sin recifrado de `flows.scope` y riesgo de enmascaramiento por filas `scope IS NULL` en `scope-review.cjs` (`H-04`), discrepancia de título sobre duplicados en `commercial-environment.test.ts:699` (`H-05`), incompatibilidad `/` en `apps/api/src/market/connection.ts:60` (`H-06`) y ausencia de copia cifrada externa de llaves/túnel fuera de `C:` (`H-07`).

---

## 2. Decisión B — Autorización comercial: **`NO-GO COMERCIAL`**

- **Se mantiene estrictamente bloqueado el desbloqueo OAuth comercial:** no existe evidencia oficial que acredite los identificadores literales de `Lumaes Manager` (`1932960715884204`) en los `375` caracteres observados, qué token habilita `GET /users/me`, cómo se representa `offline_access` ni la ausencia formal de `urn:mp:`.
- **Bloqueo del canal de Soporte ML Developers (Sección 16):** conforme a lo documentado en `PROJECT_STATUS.md`, `HANDOFF.md`, `CHANGELOG.md` y `ROADMAP.md`, el formulario de Soporte en Mercado Libre Developers (*Productos → Autenticación y autorización → Lumaes Manager*) exigió certificación del *Developer Partner Program*, impidiendo enviar la consulta o crear un ticket. **No existe ninguna consulta enviada ni ticket pendiente de respuesta.**
- Esta aprobación técnica con observaciones **no autoriza**: modificar `scope-policy.cjs`, ampliar allowlist, introducir `Client Secret`, ejecutar `AddEgress`, abrir `AUTORIZACION_PUNTUAL`, emitir tercer consentimiento, consultar Mercado Libre ni activar `F13.3`.
