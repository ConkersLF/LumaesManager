# F10.2B.2B · Inventario Docker actualizado y candidatos a limpieza selectiva

Capturado tras detener ordenadamente `lumaaudit141` y `lumb2aprivate` manteniendo **todos los volúmenes intactos** (`0` volúmenes eliminados, `0` ejecuciones de `docker system prune`).

## 1. Comparativa de estado Docker en Windows Desktop

| Recurso | Al concluir F10.2B.2A.1 | Estado efectivo al concluir F10.2B.2B | Delta / Causa |
|---|---|---|---|
| **Contenedores totales** | `388` (`27` activos, `361` detenidos) | **`388` (`27` activos, `361` detenidos)** | Idéntico (`0` contenedores huérfanos retenidos; `189.4 MB` totales) |
| **Volúmenes locales** | `159` (`4.905 GB`) | **`162` (`4.935 GB`)** | `+3` (`4.887 kB` reclamables, incremento de volumen anónimo sin borrar durante pruebas de contenedor) |
| **Imágenes (`docker system df`)** | `123` (`60.93 GB`, `31.61 GB` recl.) | **`123` (`60.93 GB`, `31.61 GB` recl.)** | Mismo total tras reconstruir `lumaescommercial:2a` y `lumaaudit141:test` |
| **Caché de construcción** | `506` (`97.82 GB`) | **`513` (`98.1 GB`, `21.16 GB` recl.)** | `+0.28 GB` por capas incrementales de reconstrucción |
| **Redes Docker** | `123` | **`123`** | Cero incremento permanente; bloque `.145` reservado en override |

## 2. Clasificación estricta de recursos

### A. Intocables del propietario (`27` contenedores activos verificados `Up 5 hours`)

- `lumaes-manager-{api,localhost,postgres,redis,web,worker}-1` y volúmenes `lumaes-manager_*`.
- `lumaf12local-{api,postgres,redis,web,worker}-1` y volúmenes `lumaf12local_*` (subred `.134` y puerto `3450`).
- `lumaui102-{api,postgres,redis,web,worker}-1` y `lumareg102*`.
- `lumaf061q-renew-1`, `lumaf06v-renew-{1,2}`.
- `cloudflared` (`guacamole_default` → `rem.lumaes.store`), `guacamole`, `guacamole-db`, `guacd`, `jboss81`, `pgadmin`, `postgres18`, `postgres_waiter`.
- `lumakeybackup136` (volumen histórico de respaldo).

### B. Datos recientes e instancias comerciales preparadas

- **`lumaescommercial_*`:** actualmente vacío / sin volúmenes pre-creados (`LUMAESCOMMERCIAL_VOLUMES=`), listo para recibir la primera inicialización privada real del propietario.
- **`lumb2aprivate` (`9` volúmenes: `admin, apikey, pgdata, pgkey, proxykey, receiverkey, redisdata, rediskey, webkey`):** detenido con `748` avisos y esquema `upgrade_v2`.
- **`lumaaudit141` (`3` volúmenes: `engraving, testpg, testredis`):** detenido tras completar la regresión `771/771` + `79/79`.

### C. Propuesta de limpieza selectiva futura (NO ejecutada; requiere autorización)

Debido a que `docker_data.vhdx` ocupa `146.88 GB` en `C:` (`218.86 GB` libres aún suficientes, no crítico), solo si el propietario desea recuperar espacio posteriormente:
1. `docker builder prune --filter "until=168h"` (~`21.16 GB` reconstruibles).
2. `docker image prune` (~`31.61 GB` de capas huérfanas sin contenedor asociado).
3. Retiro selectivo de contenedores/volúmenes históricos cerrados `lumaaudit119`–`lumaaudit140` (excluyendo siempre el apartado **A**, `lumaaudit141`, `lumb2aprivate`, `lumaescommercial` y respaldos). **Nunca ejecutar `docker system prune -a --volumes`.**
