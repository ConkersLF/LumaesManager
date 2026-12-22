# Ejecución independiente de los siete recorridos (`scripts/run-close-3c.ps1`)

Se verificó previamente que `scripts/lab-close-3c.yaml` e `infrastructure/docker/compose.commercial.close-3c.yaml` utilizan exclusivamente proyectos sintéticos efímeros (`lc3*`), redes internas aisladas (`internal: true`), `SYNTHETIC_CLOSE=isolated` y la referencia de imagen local `postgres:18-bookworm@sha256:e742a2668255221388004f3a42b6150a2103f5054ab3a4a93ae9e4f01e551c35` sin intervenir `lumaaudit155` ni `lumaescommercial`.

## 1. Incidencia de red previa en host y resolución limpia

Durante el primer intento de ejecución secuencial (`task-1479`), el caso `None` aprobó normalmente (`rc=0`, `103.4 s`), pero `Operators` abortó al segundo `0.77` con `all predefined address pools have been fully subnetted`: Docker Desktop había agotado sus `31` subredes bridge por defecto (`172.17..31` y `192.168.0..240/20`) por acumulación de `16` redes `lc3*` residuales de corridas previas del arnés (`run-close-3c.ps1` detiene contenedores con `compose stop` sin retirar la red bridge virtual). Sin ejecutar limpiezas globales y sin eliminar volúmenes ni contenedores, se retiraron exactamente `12` redes puente `lc3*` antiguas ya detenidas y se reanudaron los seis casos restantes con éxito total (`task-1503`, `rc=0` en los `6`).

## 2. Tabla consolidada de ejecución (7/7 aprobados)

| Recorrido `-Fault` | Proyecto sintético | Imagen efectiva | Hora inicio (local) | Duración | Código salida | Aserciones y evidencia principal observada |
|---|---|---|---|---|---|---|
| `None` | `lc3b8fb315d6` | `lumaescommercial:3c-close-01` | `2026-12-21T14:01:51-06:00` | `103.40 s` | `0` | `OUTCOME held` + `CLOSED_AND_RECONCILED`; latencia `26 s` → `EGRESS_STOP_BLOCKED: CLOSED_PENDING_RECONCILIATION` (`inFlightExchanging=1`, `BLOCKED_IDS_UNCHANGED`), bloqueo concurrente `EgressDown`/`OpenAuthWindow`, `RECHECK_OK` (`heldFlows=2`); `3` vínculos + `BACKUP_VERIFY_OK` + `REHYDRATED_CLOSED_3_LINKS`; `SAFE_STOP_OK`; rechazo SQL `REJECTED`; `UNRESOLVED`; `PRIOR_HELD_MASKED_UNCERTAIN_IN_OLD_QUERY`; `Error EAI_AGAIN` SQL caído; `LEGACY_RECREATED_WITH_PENDING`; `STOP_OK` |
| `Operators` | `lc378f78d7ce` | `lumaescommercial:3c-close-01` | `2026-12-21T14:04:16-06:00` | `25.24 s` | `0` | `UPGRADE_V3_OK`, `OPERATORS_SERIALIZED` (exclusión Windows Mutex entre procesos `commercial-control.ps1`) |
| `api` | `lc38e68da976` | `lumaescommercial:3c-close-01` | `2026-12-21T14:04:41-06:00` | `33.06 s` | `0` | Kill `api-1` en `exchanging`; `CloseAuthWindow` y `EgressDown` bloqueados (`CLOSED_PENDING_RECONCILIATION`, `FAULT_BLOCKED_api`) |
| `egress` | `lc3c6b9f591c` | `lumaescommercial:3c-close-01` | `2026-12-21T14:05:14-06:00` | `21.26 s` | `0` | Kill `egress-1` en vuelo; `flows.status=uncertain`; bloqueo (`UNCERTAIN_REQUIRES_REVIEW`, `uncertainFlows=1`, `FAULT_BLOCKED_egress`) |
| `Stop` | `lc31cb5b497b` | `lumaescommercial:3c-close-01` | `2026-12-21T14:05:36-06:00` | `29.40 s` | `0` | `STOP` en SQL incrementa generación e impide persistencia tardía (`STOP_GENERATION_OK`) |
| `Expiry` | `lc3a39579eb0` | `lumaescommercial:3c-close-01` | `2026-12-21T14:06:05-06:00` | `32.68 s` | `0` | Flujo `1+1` con expiración posterior preserva custodia `HELD`, `CLOSED_AND_RECONCILED` y `EXPIRY_HELD_OK` |
| `Persistence` | `lc3926badf7c` | `lumaescommercial:3c-close-01` | `2026-12-21T14:06:38-06:00` | `30.80 s` | `0` | Error simulado al guardar custodia → `flows.status=uncertain`, bloqueo `EgressDown`/`CloseAuthWindow` (`UNCERTAIN_REQUIRES_REVIEW`, `PERSISTENCE_UNCERTAIN_OK`) |

## 3. Conservación del almacenamiento y alcance integral (`Sección 18`)

- Todos los contenedores y volúmenes `_fixture` de los `7` recorridos quedaron detenidos y preservados sin borrado al concluir (`Exited`).
- Aunque el laboratorio usa módulos reales (`admin.cjs`, `oauth.cjs`, `egress.cjs`) con PostgreSQL, mTLS y Docker Compose reales sobre procesos independientes (`api`, `egress`, `web`, `mlfake`, `testdb`), el arnés no ejecuta el panel administrativo completo ni el endpoint HTTP comercial público (`server.cjs` `/internal/oauth/confirm`); en revisión estática (`server.cjs:159,661`, `egress.cjs:425,467`) se constató la diferencia de timeouts reales (`3500 ms` proveedor / `8000 ms` API→Egress / `18500 ms` proxy) documentada en `HALLAZGO-CT-04`.
