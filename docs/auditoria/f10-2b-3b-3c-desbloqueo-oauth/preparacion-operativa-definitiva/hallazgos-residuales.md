# Hallazgos residuales y nuevo bloqueo operativo observado (`Sección 11` y `Sección 29`)

## 1. Nuevo bloqueo operativo detectado en vivo (`HALLAZGO-OP-01`)

### `HALLAZGO-OP-01` · Falla de `commercial-control.ps1 -Action Up` y `TunnelUp` pre-Egress por servicio `egress` sin `profiles: [egress]` en `compose.commercial.close-3c.yaml` *(Bloqueante de recuperación completa Etapa 1)*
- **Archivos implicados:** [`infrastructure/docker/compose.commercial.close-3c.yaml`](../../../../../infrastructure/docker/compose.commercial.close-3c.yaml) (y [`compose.commercial.identity-3c.yaml`](../../../../../infrastructure/docker/compose.commercial.identity-3c.yaml)) frente a [`scripts/commercial-control.ps1:22,139,209`](../../../../../scripts/commercial-control.ps1#L139).
- **Evidencia directa observada:**
  Al ejecutar `commercial-control.ps1 -Action Up -ProjectName lumaescommercial -ExtraComposeFiles @($close3c)` cuando `AddEgress` aún no se ha ejecutado (`$composeArgs` excluye `compose.commercial.egress.yaml`), `close-3c.yaml` introduce `services.egress.image: lumaescommercial:3c-close-01` sin `profiles: [egress]`. Docker Compose crea la red `lumaescommercial_default` (`internal=false`) y el contenedor stub `lumaescommercial-egress-1` (`cmd=["node"]`, `mounts=[]`), que termina de inmediato con `Exited (0)`, provocando `container lumaescommercial-egress-1 exited (0)` y código de salida **`1`** en `Up` (el mismo comportamiento bloquearía `TunnelUp` en línea `209`).
- **Estado y postura:** Siguiendo las **Secciones `29` y `36`**, **no** se modificó `compose.commercial.close-3c.yaml` ni `commercial-control.ps1` ni se ejecutó Docker manual para eludir las guardas; se detuvo `TunnelUp` y la Etapa 2.
- **Solución requerida previa a reanudar Etapa 1 (con especificación autorizada):** agregar `profiles: [egress]` bajo `services.egress` en `compose.commercial.close-3c.yaml` (y `identity-3c.yaml`) o aplicar `Up`/`TunnelUp` únicamente sobre los servicios de preparación (`postgres redis receiver api web proxy` / `connector`) sin instanciar un servicio `egress` huérfano; además retirar limpiamente el contenedor stub `lumaescommercial-egress-1` (`Exited 0`) y la red residual `lumaescommercial_default`.

## 2. Incidencia de custodia durante verificación histórica (`20-dic`)

- El propietario confirmó que no localizó la clave de recuperación de `lumaescommercial-prep-20261220-123135.box` (solo disponía de la del `17-dic`, de la instalación previa al formateo). Dicho respaldo queda registrado como **no verificable**, reemplazado por el nuevo respaldo verificado `lumaescommercial-prep-20261221-recup.box` (clave separada en `.lumaes-custodia\KeyLumaesManager-20261221.txt`; recordar resguardo externo de este nuevo par).

## 3. Hallazgos técnicos diferidos de la auditoría anterior (`Sección 11`)

Conservados sin cambios funcionales (fail-closed) y documentados para el futuro tercer intento:
- **`CT-01`:** `guard_v3.sql:48` / `admin.cjs:184` sobrescriben `close_reason` con `'ttl_expired'` si la ventana expira entre `oauth_exchange` y `users/me` (conserva `UNCERTAIN_REQUIRES_REVIEW` fail-closed, pero rompe `LEFT JOIN` `flow:`).
- **`CT-02`:** rechazo determinístico previo a `/oauth/token` (`token_calls=0`) tras reclamo CTE (`oauth.cjs:279,503`) clasifica como `UNRESOLVED` en `admin.cjs:61,64`.
- **`CT-03`:** scripts auxiliares `commercial-backup.ps1:70` y `commercial-provision.ps1:73` citan `identity-3c.yaml`; mitigable usando siempre `$close3c` e inspeccionando `sha256:05f0b7...`.
- **`CT-04`:** diferencia entre timeout real (`3500`/`8000` ms) y latencia sintética de `26 s`, y acumulación de redes `lc3*` en `run-close-3c.ps1`.
