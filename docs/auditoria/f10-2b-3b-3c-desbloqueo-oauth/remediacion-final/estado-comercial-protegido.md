# Estado comercial protegido (`lumaescommercial`)

## 1. Estado observado al cierre sin intervención

Comprobado de forma estrictamente no destructiva mediante `docker ps -a`, `docker volume ls` e inspección de imágenes:

- **Proyecto Docker:** `lumaescommercial` (**permaneció detenido y sin modificaciones**).
- **Contenedores (`7` detenidos externamente):**
  - `lumaescommercial-connector-1` (`4955524aeaa3`) -> `Exited (255)`
  - `lumaescommercial-proxy-1` (`lumaescommercial:2a`) -> `Exited (255)`
  - `lumaescommercial-web-1` (`lumaescommercial:2a`) -> `Exited (255)`
  - `lumaescommercial-api-1` (`lumaescommercial:2a`) -> `Exited (255)`
  - `lumaescommercial-redis-1` (`redis:7.4-alpine`) -> `Exited (255)`
  - `lumaescommercial-receiver-1` (`lumaescommercial:2a`) -> `Exited (255)`
  - `lumaescommercial-postgres-1` (`postgres:18-bookworm`) -> `Exited (255)`
- **Volúmenes existentes (`10` intactos):** `pgdata`, `redisdata`, `pgkey`, `rediskey`, `admin`, `webkey`, `proxykey`, `apikey`, `receiverkey`, `tunnelkey`. El volumen `egresskey` **no existe** (mediador aún no aprovisionado).
- **Imágenes base conservadas:** `lumaescommercial:2a` (`2ca2b9f270df`) y `lumaescommercial:3c-identity-49421b6-01` (`3f35dad4850b`) intactas; la nueva candidata `lumaescommercial:3c-identity-remediacion-02` (`sha256:78ed5010...`) **no** fue desplegada sobre `lumaescommercial`.
- **Estado operativo interno:** No arrancado; el estado interno vivo de PostgreSQL deberá verificarse de manera controlada en la futura recuperación operativa autorizada sin asumir ni reconstruir registros históricos a priori.

## 2. Entornos privados de laboratorio verificados sin daño

- **`lumaui102`:** intacto y activo en `ML_MODE=disabled`.
- **`lumaaudit155`:** detenido limpiamente conservando sus volúmenes tras aprobar `46/46` archivos Vitest y `79/79` escenarios WireMock.
- **`lumaes-manager-test-f03` y bases sintéticas `luma3caudit_*`:** detenidos e intactos sin eliminar almacenamiento.
- **Servicios ajenos:** `guacamole`, `jboss81`, `postgres18`, `pgadmin`, `postgres_waiter` y `cloudflared` ajenos permanecen intactos.
