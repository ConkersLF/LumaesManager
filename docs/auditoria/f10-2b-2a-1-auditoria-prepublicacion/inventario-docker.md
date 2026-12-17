# F10.2B.2A.1 · Inventario Docker actualizado y candidatos a limpieza

Comparativa exacta respecto al cierre de F10.2B.2A (`388` contenedores, `27` activos, `361` detenidos, `143` volúmenes, `123` imágenes, `60.93 GB` imágenes, `97.68 GB` caché). Ninguna limpieza global fue ejecutada y ningún volumen fue eliminado (`0` borrados).

## Estado observado al cierre de F10.2B.2A.1

- **Contenedores:** `388` totales (`27` activos `Up 4 hours`, `361` detenidos).
- **Volúmenes locales:** `159` (`4.905 GB` totales; incremento `+16` correspondiente exclusivamente a `18` volúmenes anónimos SHA-256 creados por ejecuciones auxiliares sin nombre en `redis:7.4-alpine`).
- **Imágenes (`docker system df`):** `123` (`60.93 GB`, `31.61 GB` reclamables; se reutilizaron las etiquetas `lumaescommercial:2a` y `lumaaudit141:test`).
- **Caché de construcción:** `506` entradas (`97.82 GB`, `20.89 GB` reclamables).

## Inventario clasificado por criticidad (SIN ejecutar limpieza)

### 1. Recursos del propietario protegidos e intocables (`27` contenedores activos)

- `lumaes-manager-{api,localhost,postgres,redis,web,worker}-1` y volúmenes `lumaes-manager_*`.
- `lumaf12local-{api,postgres,redis,web,worker}-1` y `lumaf12local_*` (`3` volúmenes).
- `lumaui102-{api,postgres,redis,web,worker}-1` (`2` volúmenes) y `lumareg102*` (`7` cont. detenidos + `2` volúmenes).
- `lumaf061q-renew-1`, `lumaf06v-renew-{1,2}`.
- `cloudflared` (`rem.lumaes.store`), `guacamole`, `guacamole-db`, `guacd`, `jboss81`, `pgadmin`, `postgres18`, `postgres_waiter`.
- `lumakeybackup136` (`1` volumen de respaldo histórico).

### 2. Contienen datos o evidencias recientes conservadas (no borrar sin respaldo o cierre previo)

- **`lumb2aprivate`** (`6` contenedores detenidos + `9` volúmenes `lumb2aprivate_{admin,apikey,pgdata,pgkey,proxykey,receiverkey,redisdata,rediskey,webkey}`): contiene claves privadas de prueba, `642` avisos en `notices`, auditoría `journal` y configuración actualizada con `upgrade_v2`.
- **`lumaaudit141`** (`7` contenedores detenidos + `3` volúmenes `lumaaudit141_{engraving,testpg,testredis}`): evidencia de regresión de las `768` pruebas, `79` escenarios y matriz visual UI v01–v18.

### 3. Reconstruibles — Candidatos futuros para limpieza selectiva autorizada por el propietario

- Caché de compilación Docker (`20.89 GB` reclamables) e imágenes huérfanas previas (`31.61 GB`).
- `18` volúmenes anónimos `anonymous_sha256` sin proyecto asociado tras inspeccionar que no correspondan a servicios activos.
- Contenedores ya detenidos de auditorías históricas superadas (`lumaaudit119`..`140`, `lumaf04*`, `lumaf05*`, `lumaf07*`, `lumaf08*`, `lumaf09*`, `lumaf10*`, `lumabat136`, `lumack102a1`, `cranky_mahavira`) y sus volúmenes no protegidos, siempre **excluyendo explícitamente** la lista del apartado 1 y respaldos.
