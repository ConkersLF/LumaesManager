# Pendientes y acciones diferidas

## 1. Compuertas del propietario antes de la recuperación operativa comercial

1. Confirmar **`H-07`**: resguardo externo separado de respaldos `.box` y llaves de recuperación del `20` de diciembre (aclarando que la llave del `17` de diciembre no bloquea si el respaldo vigente del `20` se verifica íntegro tras su recuperación/uso).
2. Autorizar expresamente la creación de un **checkpoint/commit local Git** agrupando las implementaciones y auditorías acumuladas posteriores a `49421b6` (conservando `d663daf` y los `11` checkpoints históricos; `git push` solo cuando el propietario decida).
3. Autorizar el inicio controlado de recuperación de `lumaescommercial` (primero `postgres` preservando `pgdata` → inspección SQL en vivo → `Up` con `compose.commercial.close-3c.yaml` y verificación SHA-256 `05f0b7...` → `VerifyClosed` → `TunnelUp`).
4. Autorizar posteriormente en etapa separada (si procede): `InstallClientSecret`, `AddEgress`, nuevo respaldo comercial verificado (`Backup` + `Verify`), y decisión expresa sobre Alternativa A/B y `LUMAES_IDENTITY_REVIEW=candidate-3c`.

## 2. Mejoras técnicas opcionales no bloqueantes detectadas en esta auditoría

1. **`HALLAZGO-CT-01`:** En una futura actualización controlada de esquema/función (`guard_v3.sql:48` y `admin.cjs:184,61`), preservar la asociación `flow:<state>` o separarla en columna `flow_state` para no perder trazabilidad SQL cuando `expires_at` caduca tras `token_calls=1` antes de `/users/me`.
2. **`HALLAZGO-CT-02`:** En `admin.cjs:64` u `oauth.cjs:503`, distinguir rechazo determinístico con `token_calls=0` para evitar bloquear `CloseAuthWindow`/`EgressDown` como `UNRESOLVED` cuando `verifyPolicySymmetry` rechaza antes de egresar.
3. **`HALLAZGO-CT-03`:** Actualizar en `scripts/commercial-backup.ps1:70`, `scripts/commercial-provision.ps1:73` y mensajes de `scripts/commercial-control.ps1:80,83` la referencia `identity-3c.yaml` hacia `compose.commercial.close-3c.yaml` / `3c-close-01`.
4. **`HALLAZGO-CT-04`:** Documentar o limpiar selectivamente las redes `lc3*_lab` antiguas al repetir ejecuciones de `scripts/run-close-3c.ps1` para evitar saturar las `31` subredes por defecto de Docker Desktop.

## 3. Pendientes externos heredados sin cambios

- Acreditar el contrato literal de scopes granulares de Mercado Libre (`APP_ID=1932960715884204`) mediante un canal oficial habilitado (formulario bloqueado por requisito de *Developer Partner Program*; cero tickets abiertos).
- Mantener pausadas e inactivas `F10.2B.3B.4`, `F10.2B.4` y `F13.3` bajo **`NO-GO COMERCIAL`**.
