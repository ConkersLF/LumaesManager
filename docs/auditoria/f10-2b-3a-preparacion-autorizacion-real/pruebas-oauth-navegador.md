# Pruebas de flujo OAuth completo en navegador real Chromium

Después de los cambios finales de `F10.2B.3A` en `server.cjs`, `oauth.cjs` y `egress.cjs`, se ejecutó la suite completa de navegador real Headless Chromium (`lumaaudit141-browser:test`) sobre red Docker `--internal` aislada con pinning SPKI y resolución HTTPS multiorigen (`manager.lumaes.store`, `api.lumaes.store`, `demo.lumaes.store`, `provider.mercadolibre.test`), alcanzando **14/14 escenarios aprobados**:

| # | Escenario verificado en navegador Chromium | Evidencia observada |
|---|---|---|
| 1 | `https://demo.lumaes.store/` | HTTP `404` (`BRW_DEMO_404_OK`) |
| 2 | Login `OWNER` + aislamiento `__Host-owner` (`SameSite=Strict`, host-only `manager.lumaes.store`) | Ausente en `api.lumaes.store` (`BRW_HOST_ONLY_OWNER_COOKIE_OK`) |
| 3 | Cross-subdomain `/start -> api/prepare (__Host-flow SameSite=Lax)` -> proveedor | `__Host-flow` ausente en `manager.lumaes.store` (`BRW_CROSS_SUBDOMAIN_PREPARE_HOST_FLOW_OK`) |
| 4 | Callback -> URL limpia `/continue` -> `/confirm` -> `egress` -> `v2.k1` `held` | `Cuenta en cuarentena · Identidad validada`, token descifrado en PG (`BRW_HAPPY_FLOW_QUARANTINE_AND_V2_HELD_OK`) |
| 5 | Consumo único (`replay` de `/prepare` y `/callback`) | Ambos bloqueados `400` (`BRW_SINGLE_USE_REPLAY_BLOCKED_OK`) |
| 6 | Revocación puntual (`#btn-revoke`) | Vista `Revocación` (`BRW_REVOKE_OK`) |
| 7 | Cancelación `?error=access_denied&error_description=...` | Error limpio sin filtrar descripción (`BRW_ML_ERROR_DESCRIPTION_OK`) |
| 8 | Alteración PKCE S256 | Rechazado por token endpoint, estado `Error`, sin reintento (`BRW_INVALID_PKCE_OK`) |
| 9 | `state` inválido e inyección `__Host-flow` manipulada | Ambos devuelven `400` (`BRW_BAD_STATE_AND_COOKIE_OK`) |
| 10 | Expiración en PostgreSQL + Redis durante autorización | Callback `400` (`BRW_EXPIRATION_OK`) |
| 11 | Carrera simultánea entre dos pestañas sobre el mismo callback | `[ 200, 400 ]` atómico (`BRW_COMPETING_TABS_RACE_OK`) |
| 12 | Sesión sustituida (`Context B` intenta confirmar flujo de `Context A`) | Panel advierte `Sesión distinta`; `POST /confirm` devuelve `403` (`BRW_SWAPPED_SESSION_BLOCKED_OK`) |
| 13 | `POST /logout` en pestaña paralela durante autorización | Retorno exige reautenticación `401` (`BRW_LOGOUT_DURING_FLOW_OK`) |
| 14 | `STOP` durante autorización | Callback `403`, sesión invalidada y login bloqueado `403` (`BRW_STOP_DURING_AUTH_OK`) |

Adicionalmente se verificaron en la misma corrida `10` registros saneados en `api_audit` (`BRW_EGRESS_AND_API_AUDIT_OK count=10`), rechazo `429` anti-ráfagas `missing-id` manteniendo `200` canónico y restauración completa `rehydrate` sobre volúmenes limpios.
