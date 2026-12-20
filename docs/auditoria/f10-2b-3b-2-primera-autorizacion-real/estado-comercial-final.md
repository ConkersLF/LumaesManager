# F10.2B.3B.2 · Estado comercial final

Estado verificado tras `CloseAuthWindow`, `EgressDown` y transacción PostgreSQL `BEGIN READ ONLY -> ROLLBACK`:

| Aspecto | Estado final verificado |
|---|---|
| **Modo operacional** | **`PREPARACION`** (`ML_MODE=PREPARACION`, `APP_ENV=commercial`) |
| **Generación y STOP** | `generation = 1`, `stopped = false`, `version = 1`, `lab = false`, `app = '1932960715884204'` |
| **Exposición de red** | `0` puertos publicados al host (`VerifyClosed` en verde) |
| **Mediador `egress`** | Detenido y eliminado tras `EgressDown`; credenciales mTLS y rol SQL `egress_mediator` conservados intactos (`EGRESS_FILES_OK`) |
| **Client Secret** | Instalado privadamente y verificado (`CLIENT_SECRET_OK`, sin sobrescritura) |
| **Flujos OAuth (`public.flows`)** | `1` flujo en estado `rejected` (`reason = 'scope_invalid'`, `tokens = NULL`, `identity_id = NULL`, `scope = NULL`) |
| **Ventanas (`public.auth_windows`)** | `1` ventana `f7b6179f-f5bb-410d-ba22-26f40aa4658d` (`status = 'consumed'`, `token_calls = 1`, `me_calls = 0`, `close_reason = 'exchange_scope_invalid'`) |
| **Auditoría (`public.api_audit`)** | `2` filas correlacionadas del único intento (`POST /oauth/token` HTTP `200`); `0` filas de `/users/me`, ventas, mensajes o renovaciones |
| **Avisos (`public.notices`)** | `0` |
| **Permisos internos (`public.permissions`)** | `1` registro interno de ticket enlazado al flujo rechazado (`0` capacidades comerciales activas) |
| **Integridad comercial** | `market_disabled` activo; agentes `F13`, renovaciones y lectores comerciales permanecen apagados |
