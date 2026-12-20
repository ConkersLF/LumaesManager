# Handoff · Suspensión de renovación controlada y escalación a Codex

La fase **F10.2B.3B.3** concluye en estado **NO-GO / BLOQUEADO** para continuar hacia `F10.2B.4` o hacia cualquier prueba de renovación controlada (`refresh_token`), al no haberse custodiado ningún flujo `held` (`heldFlows = 0`).

## Estado exacto entregado a Codex y al propietario

1. **Entorno comercial seguro y cerrado:** `lumaescommercial` permanece en `PREPARACION`, `generation = 1`, `stopped = false`, egreso detenido, cero puertos publicados, 7 servicios comerciales saludables (5 intactos desde antes de `F10.2B.3B.3`, `api` y `web` en `lumaescommercial:f10-2b-3b-2a` mediante `$env:LOCALAPPDATA\Lumaes-3B2A-override.yaml`).
2. **Contrato verificado hasta HTTP 200:** Queda acreditado en dos intentos reales que `Client ID`, `Client Secret`, `redirect_uri`, `PKCE S256` y `egress_mediator` mTLS funcionan correctamente frente a Mercado Libre (`HTTP 200` en `387 ms`), pero la validación de `scope` rechaza el payload real de **375 caracteres** bajo la regla `ALLOWED_ML_SCOPES = {'read', 'write', 'offline_access'}`.
3. **Objetivo de la siguiente remediación de Codex (propuesta técnica para análisis independiente):**
   - Consultar los permisos funcionales aprobados de `Lumaes Manager` (`1932960715884204`) en la documentación oficial de Mercado Libre / URN granulares (`permisos-funcionales.md`: usuarios, comunicaciones pre y posventa, facturación de venta, ventas y envíos, más `offline_access` y scopes administrativos OAuth de Mercado Libre).
   - Evaluar e implementar en `oauth.cjs` (junto con pruebas unitarias, negativas e integrales) una política estricta pero compatible con los scopes URN oficiales de Mercado Libre DevCenter —o un mecanismo explícitamente autorizado y acotado para clasificar tokens URN conocidos y preservar la distinción estricta entre permisos concedidos por ML y capacidades bloqueadas internamente— sin debilitar la protección contra `scope_omitted`, `scope_invalid_format`, inyección, o ausencia de `offline_access` / capacidades mínimas necesarias.
   - Publicar una nueva imagen auditable y su guía/superposición actualizada antes de autorizar un eventual tercer intento.
4. **Precondición del propietario antes del próximo intento:** Volver a revocar `Lumaes Manager` dentro de *Mi cuenta → Seguridad → Aplicaciones conectadas* en Mercado Libre tras confirmar que no quedaron permisos activos del segundo canje (`03:43:21.104Z`).
