# F10.2B.2A · Pendientes, bloqueos y deuda documentada

## Bloqueos deliberados por alcance de F10.2B.2A (no son errores de implementación)

1. **Publicación externa y Cloudflare (`F10.2B.2B`):** no se crearon túneles reales, registros DNS ni políticas Access; `demo.lumaes.store`, `api.lumaes.store` y `manager.lumaes.store` permanecen sin publicar y `connector` permanece en `profiles: [future]`.
2. **Credenciales y vinculación real (`F10.2B.3`):** el propietario no ha introducido el `Client Secret` real ni la contraseña operativa en producción; `ML_MODE` permanece en `PREPARACION` y `oauthfake`/canje comercial real continúan cerrados.
3. **Consultas, mensajería y operación autónoma (`F13.3+`):** todas las lecturas de ventas, envíos, mensajería, marcado como leído, publicaciones y agentes F13 siguen bloqueados (`market_disabled` intacto).

## Deuda técnica y arquitectura acotada para fases posteriores

1. **Cookie `__Host-flow` entre `manager.lumaes.store` y `api.lumaes.store`:** dado que las cookies `Host-only` no cruzan subdominios y `api.lumaes.store` solo expone `/auth/mercadolibre/callback` y `/webhooks/mercadolibre` en el proxy actual, `F10.2B.2B`/`F10.2B.3` deberá elegir entre habilitar `/auth/mercadolibre/prepare` en `api` (emitir `__Host-flow` antes del salto) o mantener el enlace navegador en el `POST` de confirmación sobre `manager`.
2. **Contenido estático de `demo.lumaes.store`:** actualmente denegado con `404` en `proxy` y `tunnel.yml` hasta definir y aprobar su contenido estático dedicado en `F10.2B.2B`.
3. **Respaldos fuera de host:** el mecanismo `operator.py backup` / `verify` se validó sintéticamente con clave externa en el entorno Docker local; antes de `F10.2B.3` deberá ejecutarse con cifrado externo replicado fuera del servidor Linux definitivo.
4. **Certificado TLS de `proxy` en edge/origin y WAF IP en Cloudflare:** pendiente de definir en `F10.2B.2B` (CA confiable de borde u origen strict SSL + reglas IP/WAF para webhooks de Mercado Libre).
5. **Coordinación distribuida `STOP` multi-host (`F13.5`/`F13.7`) y rotación programada completa (`F13.6`):** fuera del alcance de `F10.2B.2A`; las ventanas residuales entre un intercambio HTTP saliente en curso y la confirmación en PostgreSQL están documentadas en `interruptor-emergencia.md`.
6. **Superficie Docker histórica acumulativa:** los volúmenes y contenedores históricos listados en `inventario-docker.md` quedan documentados como candidatos para futura limpieza selectiva autorizada por el propietario (ninguno eliminado durante esta actividad).
