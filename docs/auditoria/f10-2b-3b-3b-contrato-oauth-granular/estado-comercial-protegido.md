# Verificación no destructiva del estado comercial protegido (`Sección 14`)

Todas las comprobaciones se ejecutaron en modo estricto de solo lectura el 17 de diciembre de 2026 sobre `lumaescommercial`, sin reiniciar servicios, modificar configuración ni eliminar registros:

| Requisito verificado | Evidencia observada |
|---|---|
| **Modo y estado** | `installation`: `id = 8f1052f4-874e-4cad-b60b-e12b9c30a108`, `app = 1932960715884204`, `lab = false`, `mode = 'PREPARACION'`, `generation = 1`, `stopped = false`. |
| **Flujos OAuth (`public.flows`)** | Exactamente **2** filas históricas `rejected` (`scope_invalid` el `03:03:19.326Z` y `scope_unexpected` el `03:43:21.148Z`), `has_scope = false`, `custody = false`, `has_identity = false`, **0** flujos `held`. |
| **Ventanas (`public.auth_windows`)** | Exactamente **2** ventanas `consumed`, ambas con `token_calls = 1`, `me_calls = 0` (`exchange_scope_invalid` y `exchange_scope_unexpected`); **0** ventanas activas. |
| **Auditoría API (`public.api_audit`)** | Exactamente **4** registros históricos (`id 1..4`): **2** respuestas externas confirmadas (`component = 'egress_mediator'`, `POST /oauth/token`, HTTP `200`, `445 ms` y `387 ms`), **2** observaciones internas (`oauth` y `oauth_internal`), **0** `GET /users/me`. |
| **Mediador de egreso y secreto** | `egress` detenido/ausente en contenedores activos; `VerifyClientSecret` = `CLIENT_SECRET_OK`; `VerifyEgress` = `EGRESS_FILES_OK`. |
| **Puertos y contenedores** | `VerifyClosed`: cero puertos comerciales publicados al host y `ML_MODE = PREPARACION`. Imagen activa de `api` y `web`: `lumaescommercial:f10-2b-3b-2a` (`sha256:a965c242...`); imagen `lumaescommercial:f10-2b-3b-3a` (`sha256:c02c93f4c889e42429c32d4f26e7817666626759623e212ed7c17356ef8c53b5`) presente localmente **sin desplegar**. |
| **Continuidad de servicios protegidos** | `lumaescommercial-postgres-1` (`Up 9 hours (healthy)`), `redis` (`Up 6 hours`), `receiver` (`Up 6 hours`), `proxy` (`Up 6 hours`), `connector` (`Up 6 hours`); y ajenos intactos (`cloudflared`, `guacamole`, `guacamole-db`, `guacd`, `lumaf12local-*`, `lumaui102-*`, `lumaes-manager-*`). |
