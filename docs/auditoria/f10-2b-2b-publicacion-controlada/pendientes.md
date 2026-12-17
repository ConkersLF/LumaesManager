# F10.2B.2B · Pendientes, acciones del propietario y limitaciones documentadas

## 1. Acciones pendientes exclusivas del propietario para cerrar `F10.2B.2B`

1. **Ajuste de energía en Windows 11 Pro (Alternativa A):** desactivar `standby-timeout-ac` e `hibernate-timeout-ac` actualmente fijados en `10 800 s` (`3 horas`) si la instancia permanecerá publicada de forma continua.
2. **Checkpoint Git opcional:** crear el commit/tag propuesto en [revision-reproducible.md](file:///D:/Desarrollo/LumaesManager/docs/auditoria/f10-2b-2b-publicacion-controlada/revision-reproducible.md) antes de abrir ventana pública.
3. **Aprovisionamiento inicial privado de `lumaescommercial`:** ejecutar `.\scripts\commercial-provision.ps1 -Action Provision` ingresando `Seller ID` y contraseña `OWNER` >= 20 caracteres (con `Client Secret` diferido `[S]`).
4. **Respaldo cifrado externo real:** generar clave con `-Action GenerateKey`, guardarla en bóveda aparte y exportar copia con `-Action Backup` hacia un destino fuera del equipo (`USB cifrado` o nube cifrada del propietario).
5. **Publicación Cloudflare en ventana autorizada:** crear túnel independiente `lumaes-commercial`, importar `<UUID>.json` con `-Action InstallTunnelJson`, configurar DNS (`manager` y `api`), Cloudflare Access + MFA, Cache Bypass y WAF IP Rate Limit, y arrancar con `-Action TunnelUp`.
6. **Validaciones externas públicas y móviles:** ejecutar y registrar las pruebas no comerciales de [validacion-publica.md](file:///D:/Desarrollo/LumaesManager/docs/auditoria/f10-2b-2b-publicacion-controlada/validacion-publica.md) y [validacion-movil.md](file:///D:/Desarrollo/LumaesManager/docs/auditoria/f10-2b-2b-publicacion-controlada/validacion-movil.md) confirmando `PREPARACION` y rechazo de rutas arbitrarias.

## 2. Bloqueos deliberados mantenidos

- Sin inicio de **F10.2B.3** (OAuth real / `AUTORIZACION_PUNTUAL`), sin `Client Secret` real, sin consultas a ventas, mensajes ni renovaciones, y sin activación de `F13.3` ni eliminación de `market_disabled`.
- Sin contratación de VPS (Alternativa B documentada y dimensionada para migración posterior).
- Sin limpieza Docker ejecutada (`lumaaudit*`, build cache `21.16 GB` e imágenes huérfanas `31.61 GB` quedaron inventariadas únicamente para autorización futura).

## 3. Limitaciones técnicas y deuda operativa conocida

- **Plan Free de Cloudflare WAF:** permite 1 sola regla Rate Limiting basada únicamente en `ip.src`; adicionalmente, si **Bot Fight Mode** global está activado, Cloudflare no permite saltarlo mediante Custom Skip Rule en el plan Free. Dado que Mercado Libre tampoco provee firma HMAC ni lista estática de IPs garantizada en estos tópicos, un abuso con miles de `_id` sintéticos distintos sigue limitado en última instancia por el techo duro SQL de `256 MiB` (`preserve()`).
- **Prueba pasiva UDP `7844`:** `Test-NetConnection` comprobó conectividad TCP `7844` y `443`; el protocolo QUIC/UDP `7844` se valida al arrancar por primera vez `cloudflared` (contando con fallback automático TCP HTTP/2 `7844`).
- **Memoria WSL2 compartida:** sin `.wslconfig`, WSL2 asigna `15.57 GiB` compartidos con `jboss81`, `guacamole` y stacks locales; mantener apagados `lumaui102`/`lumareg102` y proyectos de auditoría cuando corra `lumaescommercial`.
- **Conteo en matriz visual (`f12-visual.cjs`):** la ejecución final en `lumaaudit141` reportó `results 60 0 51 0` (las `60` comprobaciones visuales de escritorio/móvil y temas claros/oscuros con `0` fallos sobre `51` respuestas HTTP 200 medidas en esa pasada).
