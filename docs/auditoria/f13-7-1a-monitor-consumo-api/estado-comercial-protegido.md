# Estado comercial protegido e infraestructura preservada (`Sección 22`)

Comprobación no destructiva ejecutada al cierre de `F13.7.1A` mediante `commercial-control.ps1`, `commercial-provision.ps1`, inspección Docker y consultas SQL de solo lectura sobre `quarantine` en `lumaescommercial-postgres-1`, sin reiniciar servicios ni alterar registros:

| Elemento comprobado | Resultado real observado | Estado |
|---|---|---|
| **Estado e instalación (`public.installation`)** | `mode = PREPARACION`, `generation = 1`, `stopped = false` (`f`). | Intacto |
| **Flujos OAuth (`public.flows`)** | Exactamente **2** filas históricas `rejected`; **0** flujos `held`. | Intacto |
| **Ventanas (`public.auth_windows`)** | Exactamente **2** ventanas `consumed` (`token_calls = 1`, `me_calls = 0`); **0** ventanas activas. | Intacto |
| **Auditoría comercial (`public.api_audit`)** | Exactamente **4** registros históricos (`id 1..4`): `POST /oauth/token` HTTP `200` `445 ms` (`egress_mediator`) + `461 ms` (`oauth`), y `POST /oauth/token` HTTP `200` `387 ms` (`egress_mediator`) + `439 ms` (`oauth_internal`). **0** `GET /users/me`. | Intacto |
| **Mediador de egreso y secretos** | `VerifyClientSecret` = `CLIENT_SECRET_OK`; `VerifyEgress` = `EGRESS_FILES_OK`; servicio `egress` ausente/detenido. | Intacto |
| **Servicios comerciales activos (`Status`)** | 7 contenedores activos y saludables (`postgres`, `redis`, `receiver`, `proxy`, `connector`, `api`, `web`). | Intacto |
| **Exposición de red (`VerifyClosed`)** | Cero puertos comerciales publicados al host y `ML_MODE = PREPARACION`. | Intacto |
| **Imágenes Docker comerciales** | `api` y `web` continúan usando `lumaescommercial:f10-2b-3b-2a` (`sha256:a965c2422c786f3bcfd76d6b971e58cab1e8c08477fc68691272caa27f5896d4`). La imagen `lumaescommercial:f10-2b-3b-3a` (`sha256:c02c93f4c889e42429c32d4f26e7817666626759623e212ed7c17356ef8c53b5`) permanece sin desplegar. | Intacto |
| **Servicios ajenos y protegidos** | `cloudflared`, `guacamole`, `guacamole-db`, `guacd`, `lumaf12local-*`, `lumaui102-*`, `lumareg102-*`, `lumaescommercial_egresskey`, volúmenes y respaldos permanecen intactos. | Intacto |
| **Contenedores temporales F13.7.1A** | `lumaaudit155` detenido limpiamente mediante `-Action stop` al finalizar las pruebas; sin proyectos adicionales en ejecución. | Detenido limpio |
