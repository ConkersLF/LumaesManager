# Validación viva del estado SQL — NO EJECUTADA (Sección 13)

## 1. Estado actual

**NO EJECUTADA**, debido a que `lumaescommercial-postgres-1` no fue iniciado en esta sesión conforme a las Secciones 4, 10 y 12.

## 2. Plan de consultas saneadas no destructivas (post-arranque autorizado de PostgreSQL)

Una vez `lumaescommercial-postgres-1` esté `healthy`, ejecutar exclusivamente consultas `SELECT` de solo lectura (sin imprimir secretos, tokens, contraseñas ni `Seller ID` completo, y tolerando ausencia de tablas `guard_v3.sql` si `AddEgress` aún no se ejecutó):
- `installation`: verificar `mode` (esperado histórico `PREPARACION`), `generation` (esperado `1`), `stopped` (esperado `false`), `checksum` y coincidencia de longitud/últimos `4` dígitos del vendedor respecto a la confirmación privada local.
- `flows`: conteo por `status`, existencia de `tokens IS NOT NULL`, `identity_id IS NOT NULL`, `reason` (sin asumir ni reconstruir filas anteriores al formateo).
- `panel_sessions`, `notices`, `journal`: conteos y últimos eventos con categorías saneadas.
- Comprobar con `to_regclass('public.auth_windows')` y `to_regclass('public.api_audit')` si `guard_v3` está presente y sus conteos antes de cualquier otra acción.

Criterio de parada: ante cualquier fila `held`/`exchanging`/`uncertain` inesperada, ventana activa, `stopped=true`, o generación `> 1`, detener sin ejecutar `EmergencyStop` automático y reportar al propietario.
