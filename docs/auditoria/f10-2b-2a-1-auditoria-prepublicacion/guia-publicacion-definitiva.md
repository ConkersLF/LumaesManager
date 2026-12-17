# F10.2B.2A.1 · Guía definitiva de publicación controlada (`F10.2B.2B`)

**No ejecutar durante F10.2B.2A.1.** Guía validada tras cerrar los bloqueos técnicos en OAuth entre subdominios, CSP/Referrer en Chromium, mediador de egreso, protección contra abuso en receptor y recuperación integral `rehydrate`.

## Paso 0 · Decisión previa del propietario

- Seleccionar destino según [alternativas-alojamiento.md](file:///D:/Desarrollo/LumaesManager/docs/auditoria/f10-2b-2a-1-auditoria-prepublicacion/alternativas-alojamiento.md) (Alternativa B: servidor Linux dedicado recomendada; mínimo `2 vCPU / 4 GB RAM / 20 GB SSD` cifrado solo para etapa inicial).
- Mantener **intactos** `rem.lumaes.store`, `Guacamole`, `lumaes-manager` y `lumaf12local`.

## Pasos ordenados de despliegue (`F10.2B.2B`, en `ML_MODE=PREPARACION`)

1. **Preparar host y repositorios (Agente/Propietario según host):** Linux LTS, Docker Engine ≥ 26, Compose v2, firewall bloqueando entrada directa a 80/443/5432/6379/8443. Clonar revisión aprobada y verificar `git status` limpio.
2. **Construir imagen comercial:** `docker compose -p lumaescommercial -f infrastructure/docker/compose.commercial.yaml --profile install build provision`.
3. **Validar manifiesto cerrado:** `docker compose -p lumaescommercial -f infrastructure/docker/compose.commercial.yaml --profile prepare config --quiet` (confirmar cero `ports`, `ML_MODE=PREPARACION` y redes `internal: true`).
4. **Aprovisionar secretos reales (Exclusivo propietario vía consola privada):**
   - `python3 infrastructure/commercial/operator.py provision` introduciendo `seller` esperado, contraseña `OWNER` ≥ 20 caracteres y `Client Secret` real de la app `1932960715884204` desde `stdin` (nunca en argumentos ni Git).
5. **Inicializar PostgreSQL comercial y barreras:**
   - `docker compose -p lumaescommercial -f infrastructure/docker/compose.commercial.yaml --profile install up -d --wait postgres`
   - `docker compose -p lumaescommercial ... --profile install run --rm --no-deps migrate migrate`
   - `docker compose -p lumaescommercial ... --profile install run --rm --no-deps migrate guard`
6. **Primer respaldo externo verificable ANTES de publicar:**
   - `python3 infrastructure/commercial/operator.py backup /ruta/externa/fuera-repo/backup-inicial.box` (clave de 43 chars base64url guardada fuera del servidor) y verificar mediante `operator.py verify` y transferencia cifrada externa.
7. **Arrancar pila interna en `PREPARACION`:**
   - `docker compose -p lumaescommercial -f infrastructure/docker/compose.commercial.yaml --profile prepare up -d --wait` (comprobar salud mTLS de `postgres`, `redis`, `api`, `web`, `receiver`, `proxy`).
8. **Configurar Cloudflare Tunnel independiente y Access (Exclusivo propietario):**
   - Crear túnel nuevo (nunca `rem.lumaes.store`), exportar certificado público de `proxy` (`/keys/proxy/cert` → `/run/secrets/proxy.crt`), guardar `tunnel.json` en `/run/secrets/tunnel.json:ro`, validar `tunnel ingress validate` sobre [tunnel.yml](file:///D:/Desarrollo/LumaesManager/infrastructure/commercial/tunnel.yml).
   - Activar Cloudflare Access + MFA solo para administradores autorizados en `manager.lumaes.store`, configurando exclusión explícita de Access interactivo y **Bypass Cache** para `api.lumaes.store/auth/mercadolibre/prepare`, `/auth/mercadolibre/callback` y `/webhooks/mercadolibre`, y reglas WAF contra abuso sobre `/webhooks/mercadolibre`.
   - Asociar DNS CNAME para `manager.lumaes.store` y `api.lumaes.store` (`demo.lumaes.store` permanece sin contenido / `404`), y arrancar el override de conector autorizado.
9. **Comprobación pública inicial cerrada (sin vinculación real todavía):**
   - Confirmar Cloudflare Access + login `OWNER` en `https://manager.lumaes.store/integracion/mercadolibre` mostrando `Preparación` con botón deshabilitado.
   - Confirmar `403` en `GET https://api.lumaes.store/auth/mercadolibre/prepare`, `GET https://api.lumaes.store/auth/mercadolibre/callback` y `POST https://manager.lumaes.store/integracion/mercadolibre/start`, y `404` en `demo.lumaes.store` y rutas arbitrarias.
10. **Corte y reversión ante anomalía:** `python3 infrastructure/commercial/operator.py stop` (`STOP` en PostgreSQL sin borrar `notices`), detener únicamente el túnel comercial manteniendo `rem.lumaes.store` intacto y nunca ejecutar `down -v`.
