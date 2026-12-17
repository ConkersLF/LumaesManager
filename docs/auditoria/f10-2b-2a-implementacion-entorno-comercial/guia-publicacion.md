# F10.2B.2A · Guía de publicación controlada (F10.2B.2B)

**No ejecutar durante F10.2B.2A.** Procedimiento para ejecutar únicamente tras revisión del propietario y aprobación expresa de F10.2B.2B en un servidor Linux dedicado.

## Distinción de responsabilidades

- **Acciones que puede preparar un agente:** validación de manifiestos Compose, pruebas con secretos sintéticos, revisión de logs saneados y comprobación de endpoints tras cada paso sin manipular credenciales reales.
- **Acciones exclusivas del propietario:** contratación y hardening del VPS, custodia de discos cifrados y copias externas, ingreso de `Client Secret`, contraseña `OWNER` y clave de respaldo, creación del túnel Cloudflare nuevo, configuración de Cloudflare Access/MFA, creación de registros DNS (`manager`, `api`) y aprobación explícita para pasar a F10.2B.3.

## Pasos ordenados de despliegue futuro

1. **Preparar host Linux:** Docker Engine >= 26, Compose v2, firewall bloqueando entrada directa a 80/443/5432/6379/8443 salvo loopback administrativo temporal, partición cifrada y usuario sin privilegios.
2. **Clonar revisión aprobada y construir imagen:** verificar commit aprobado y ejecutar `docker compose -p lumaescommercial -f infrastructure/docker/compose.commercial.yaml --profile install build provision`.
3. **Validar configuración cerrada:** `docker compose -p lumaescommercial -f infrastructure/docker/compose.commercial.yaml --profile prepare config --quiet` (confirmar cero puertos y `ML_MODE=PREPARACION`).
4. **Aprovisionar secretos privados:** iniciar solo consola privada local del propietario con `operator.py provision` (Client Secret real de `1932960715884204`, `seller` esperado, contraseña `OWNER` >= 20 caracteres); verificar creación en volúmenes separados.
5. **Inicializar base y barreras:** levantar `postgres` (`--profile install up -d --wait postgres`), ejecutar `migrate` y `migrate guard`, comprobar base vacía y cero ventas/conexiones.
6. **Validar respaldo inicial antes de publicar:** ejecutar `operator.py backup <ruta_externa_absoluta>` con clave independiente de 43 caracteres `base64url`, comprobar restauración con `operator.py verify <ruta_externa_absoluta>` y almacenar copia cifrada fuera del servidor.
7. **Levantar servicios internos en `PREPARACION`:** `docker compose -p lumaescommercial -f infrastructure/docker/compose.commercial.yaml --profile prepare up -d --wait`. Confirmar salud de los 6 servicios.
8. **Configurar Cloudflare Access y nuevo túnel:** crear túnel independiente (nunca reutilizar `rem.lumaes.store`), montar su credencial en `/run/secrets/tunnel.json` y el certificado público de `proxy` en `/run/secrets/proxy.crt`, habilitar Access con MFA para `manager.lumaes.store`, validar `tunnel.yml` y asociar DNS para `manager` y `api` (`demo` permanece en 404/sin publicar).
9. **Validación externa inicial (en `PREPARACION`):** confirmar TLS válido, Cloudflare Access + login `OWNER` en `manager.lumaes.store` mostrando `Preparación` con botón deshabilitado, `403` en `GET /auth/mercadolibre/callback`, `404` en rutas ajenas y `400` ante notificación sintética ajena sin consultar datos reales.
10. **Corte y reversión ante anomalía:** ejecutar `operator.py stop` (`STOP` en PostgreSQL sin borrar datos), retirar únicamente las rutas/DNS nuevos de `manager` y `api` manteniendo `rem.lumaes.store` intacto, y conservar logs saneados. Nunca ejecutar `down -v`.
