# Decisión formal de auditoría (`Sección 32`)

## A. Auditoría técnica: **`APROBADA CON OBSERVACIONES`**

**Justificación basada en evidencia:**
Todas las garantías críticas del cierre transaccional y conciliación OAuth quedaron acreditadas mediante ejecución real sobre PostgreSQL 18, Docker Compose multi-proceso con mTLS real y Windows PowerShell 5.1:
- `CloseAuthWindow` bloquea por `CLOSED_PENDING_RECONCILIATION` / `UNCERTAIN_REQUIRES_REVIEW` (`rc != 0`) conservando intactos los IDs de `API`, `Egress` y `Web` ante latencias mayores a `10 s` o caídas (`api`, `egress`, `Persistence`), y omite recreaciones redundantes cuando los servicios ya están en `PREPARACION` (`RECHECK_OK`);
- `EgressDown` valida SQL en tiempo real e impide detener ante trabajo en vuelo, estado incierto, consumo sin asociación, PostgreSQL inaccesible, `STOP` o paridad incompatible;
- `oauth.cjs` correlaciona atómicamente ventana y flujo mediante `WITH claim` (`flow:<sha256_64>`), `egress.cjs` verifica el prefijo de `24` caracteres antes de conceder presupuesto (`token_calls=0` ante desajuste o `NULL` en PostgreSQL 18), y `admin.cjs` distingue correctamente `HELD`, `REJECTED` (incluido rechazo OAuth sintético real `identity_mismatch`), `IN_FLIGHT`, `UNCERTAIN`, `UNUSED` y `UNRESOLVED` preservando los enlaces en `Backup`/`Verify`/`Rehydrate` (`REHYDRATED_CLOSED_3_LINKS`);
- `Global\LumaesControl_<ProjectName>` serializa en Windows PowerShell 5.1 con aislamiento entre proyectos y recuperación tras `AbandonedMutexException`, y `EmergencyStop` bloquea persistencia tardía incluso tras `1+1`;
- La imagen candidata `lumaescommercial:3c-close-01` (`sha256:05f0b7d4399953b14aa372733c256d5ec937535cd7eefb550b5016b67eeb9cde`) coincide `14/14` con el árbol local sin modificar `validateOAuthScopes` ni habilitar capacidades ni activación granular por defecto.

Se registran como observaciones no bloqueantes `HALLAZGO-CT-01` (sobrescritura a `'ttl_expired'` en expiración intermedia entre `token` y `users/me`, manteniendo fail-closed hacia `UNRESOLVED`), `HALLAZGO-CT-02` (clasificación `UNRESOLVED` en rechazo pre-token post-reclamo), `HALLAZGO-CT-03` (referencias residuales a `identity-3c.yaml` en `Backup`/`Provision`) y `HALLAZGO-CT-04` (timeout `3500`/`8000` ms real vs `26 s` sintéticos y retención de redes en `run-close-3c.ps1`).

---

## B. Continuidad operativa: **`LISTA PARA RECUPERACIÓN OPERATIVA CON AUTORIZACIÓN`**

**Separación expresa de compuertas:**
- **Impedimentos técnicos bloqueantes:** **Ninguno** para iniciar la recuperación controlada de la infraestructura `lumaescommercial` en `PREPARACION` ni para continuar con el plan operativo sobre `compose.commercial.close-3c.yaml` (`lumaescommercial:3c-close-01`). No se requiere otra auditoría general ni otra intervención automática de Codex para desbloquear la recuperación operativa (salvo que el propietario decida corregir opcionalmente `HALLAZGO-CT-01`/`CT-02`/`CT-03` antes de habilitar futuras ventanas externas).
- **Impedimentos de gobierno / propietario pendientes:** Confirmación completa de `H-07` y autorizaciones explícitas del propietario (`Sección 4` / `Sección 26 B`) para: checkpoint local Git, arranque de PostgreSQL comercial existente, despliegue de `3c-close-01`, recuperación de `TunnelUp`, futura instalación privada de `Client Secret` / `AddEgress` y futura elección entre Alternativa A/B.

---

## C. Autorización comercial: **`NO-GO COMERCIAL`**

Permanece prohibido iniciar un tercer consentimiento OAuth real con Mercado Libre, abrir `AUTORIZACION_PUNTUAL` comercial, renovar tokens o habilitar fases operativas (`F10.2B.3B.4`, `F10.2B.4`, `F13.3`).
