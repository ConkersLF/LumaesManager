# F10.2B.2A · Estados de autorización

Definidos en `states` de [oauth.cjs](file:///D:/Desarrollo/LumaesManager/infrastructure/commercial/oauth.cjs) y restringidos por esquema SQL en `installation.mode`.

| # | Estado | Permitido en SQL `installation.mode` | Estado en F10.2B.2A |
|---|---|---|---|
| 1 | `DESHABILITADO` | Sí | Activo cuando `STOP` o `ML_MODE=DESHABILITADO` |
| 2 | `PREPARACION` | Sí | **Estado fijo del entorno comercial real en F10.2B.2A** |
| 3 | `AUTORIZACION_PUNTUAL` | Sí | Ensayado exclusivamente en modo sintético aislado (`lab=true`) |
| 4 | `LECTURA_CONTROLADA` | Sí | Reservado para fases posteriores; bloqueado |
| 5 | `MONITOREO` | Sí | Reservado para fases posteriores; bloqueado |
| 6 | `OBSERVACION` | Sí | Reservado para fases posteriores; bloqueado |
| 7 | `MENSAJERIA` | **No (excluido en CHECK)** | Bloqueado por código y por restricción SQL |
| 8 | `AUTOMATIZACION` | **No (excluido en CHECK)** | Bloqueado por código y por restricción SQL |

## Protecciones

- `server.cjs` solo arranca si `ML_MODE` es `DESHABILITADO` o `PREPARACION`.
- Las solicitudes del navegador no pueden cambiar el estado ni activar una conexión comercial aunque existan filas en `flows`.
- `coordinator.gate()` en `oauth.cjs` bloquea incluso en ensayos internos cualquier intento cuando `lab=false` durante F10.2B.2A.
