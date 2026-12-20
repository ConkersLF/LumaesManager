# Pendientes y bloqueos al cierre de `F10.2B.3B.3`

1. **Bloqueo principal (`Alta / Crítica operativa`):** Remediar con **Codex** (actividad de análisis y código dedicada) el rechazo `scope_unexpected` (`length: 375`) en [oauth.cjs](../../../infrastructure/commercial/oauth.cjs#L30-L47), definiendo explícitamente los scopes granulares URN oficiales de Mercado Libre admitidos para `Lumaes Manager` (`1932960715884204`) —sin permitir capacidades fuera de política interna ni omitir validaciones RFC 6749/offline_access— y generar una nueva imagen auditable.
2. **Revocación externa por el propietario:** Confirmar en la cuenta vendedora de Mercado Libre la revocación del acceso potencialmente emitido tras el HTTP 200 del segundo canje (`2026-12-18T03:43:21.104Z`).
3. **Respaldo posterior a OAuth (`F10.2B.3B`):** Pendiente hasta completar exitosamente un flujo `held` con identidad validada (`matches = true`, `custody = true`), cerrar ventana y detener Egress.
4. **Mantenimiento de superposición Compose:** Mantener `$env:LOCALAPPDATA\Lumaes-3B2A-override.yaml` en cualquier acción de `commercial-control.ps1` mientras los manifiestos base sigan referenciando `lumaescommercial:2a` (o actualizarla cuando exista imagen remediada por Codex).
5. **Actividades congeladas:** Permanecen detenidas `F10.2B.4` (lectura/renovación controlada), consumidores comerciales, mensajería y `F13.3`.
