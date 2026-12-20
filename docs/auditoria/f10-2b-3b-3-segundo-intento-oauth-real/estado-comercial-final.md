# Estado comercial final tras `F10.2B.3B.3`

| Dimensión | Estado verificado tras cierre |
|---|---|
| Proyecto Docker | `lumaescommercial` |
| Modo operativo | `PREPARACION` |
| `generation` | `1` |
| `stopped` | `false` (`EmergencyStop` no invocado) |
| Mediador de egreso | Detenido y removido (`EgressDown`), volúmenes conservados |
| Servicios activos (7) | `api` (`f10-2b-3b-2a`, healthy), `web` (`f10-2b-3b-2a`, healthy), `proxy` (healthy), `receiver` (healthy), `connector` (Up 5 h, túnel activo), `postgres` (healthy), `redis` (healthy) |
| Puertos comerciales al host | Cero |
| Flujos OAuth (`public.flows`) | `2` (`rejected` `scope_invalid`, `rejected` `scope_unexpected`); `0` `held` |
| Custodia de tokens | `0` (`tokens = null`) |
| Ventanas (`public.auth_windows`) | `2` (`consumed`, sin ventanas activas) |
| `public.api_audit` | `4` filas totales (`2` respuestas externas confirmadas HTTP 200 en `egress_mediator`, `0` `/users/me`) |
| `public.notices` | `0` filas |
| `public.permissions` | `2` filas |
| `public.panel_sessions` | `4` filas |
| `public.journal` | `14` filas |
| Operación comercial real | Cero ventas, productos, mensajes, pagos o renovaciones consultadas |
| Decisión actual | **BLOQUEADO / NO-GO** para tercer intento hasta remediación de Codex y nueva revocación externa |
