# F10.2B.2A · Inventario Docker actualizado

Comparativa exacta respecto a la línea base de F10.2B.2 (`375` contenedores, `27` activos, `348` detenidos, `131` volúmenes, `119` imágenes en `docker system df`, `96.77 GB` de caché de construcción), verificada tras detener ordenadamente los contenedores temporales de auditoría de esta actividad sin ejecutar limpiezas globales ni eliminar volúmenes.

## Estado global observado al cierre

- **Contenedores:** `388` totales (`27` activos, `361` detenidos).
- **Volúmenes locales:** `143` totales (`4.887 GB`, cero eliminados).
- **Imágenes (`docker system df`):** `123` (`60.93 GB`).
- **Caché de construcción:** `496` entradas (`97.68 GB`).

## Recursos propios de Codex y F10.2B.2A (reutilizados y detenidos ordenadamente)

- **Imágenes construidas (+4 respecto a línea base):**
  - `lumaescommercial:2a` (`e59916aaa7cf`, `1.62 GB`).
  - `lumaaudit141:test` (`8ace931ff475`, `1.76 GB`).
  - `lumaaudit141-browser:test` (`6feb11893861`, `2.83 GB`).
  - `lumaaudit141-deps:test` (`b07da683a796`, `1.62 GB`).
- **Contenedores de auditoría detenidos al cierre (`+13` detenidos conservando volúmenes):**
  - `lumb2aprivate-*` (`6` servicios): `postgres`, `redis`, `api`, `web`, `receiver`, `proxy`.
  - `lumaaudit141-*` (`7` servicios): `postgres`, `redis`, `wiremock`, `oauthfake`, `api`, `web`, `worker`.
- **Volúmenes nuevos conservados (`+12`):**
  - `lumb2aprivate_{admin,apikey,pgdata,pgkey,proxykey,receiverkey,redisdata,rediskey,webkey}` (`9`).
  - `lumaaudit141_{engraving,testpg,testredis}` (`3`).
- **Redes privadas asociadas:** `lumb2aprivate_{edge,front,intake,callback,panel,data,inbox,cache,paneldb}` (`9`) y `lumaaudit141_{backend,private,simulator}` (`3`).

## Entornos del propietario activos e intactos (`27` contenedores activos, `Up 3 hours`)

- `lumaes-manager-{api,localhost,postgres,redis,web,worker}-1`.
- `lumaf12local-{api,postgres,redis,web,worker}-1`.
- `lumaui102-{api,postgres,redis,web,worker}-1`.
- `lumaf061q-renew-1`, `lumaf06v-renew-1`, `lumaf06v-renew-2`.
- `cloudflared`, `guacamole`, `guacamole-db`, `guacd`, `jboss81`, `pgadmin`, `postgres_waiter`, `postgres18`.

## Candidatos para futura limpieza selectiva (NO ejecutada)

Solo tras revisión y autorización expresa del propietario podrá evaluarse retirar en una ventana separada:
- Contenedores históricos ya detenidos de campañas anteriores (`lumaf04*`, `lumaf05*`, `lumaf061*`, `lumaf07*`, `lumaf08*`, `lumaf09*`, `lumaf10*`, `lumabat136`, `lumack102a1`, `lumaaudit119`..`140`, `lumaaudit141`, `lumb2aprivate`), junto con sus volúmenes no vinculados a respaldos.
- **Lista de protección obligatoria (no eliminar jamás en limpieza selectiva):** `lumaes-manager*`, `lumaf12local*`, `lumaui102*`, `lumareg102*`, `lumaf06*`, `guacamole*`, `guacd`, `cloudflared`, `jboss81`, `pgadmin`, `postgres18`, `postgres_waiter` y todos los respaldos/volúmenes de recuperación del propietario.
