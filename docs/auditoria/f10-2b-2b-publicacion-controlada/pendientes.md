# F10.2B.2B · Pendientes, acciones del propietario y limitaciones documentadas

## 1. Acciones de cierre completadas en `F10.2B.2B`

1. [x] **Ajuste de energía en Windows 11 Pro (Alternativa A):** comprobado `STANDBYIDLE=0` e `HIBERNATEIDLE=0` en corriente alterna.
2. [x] **Checkpoint previo a publicación:** creado `checkpoint-f10-2b-prepublicacion-comercial` (`d663dafeca42dd5b4b6214a7779bf5c6a30de5d3`).
3. [x] **Aprovisionamiento inicial privado de `lumaescommercial`:** completado en `PREPARACION` con `CLIENT_DEFERRED` y verificado (`F10.2B.2B.1`).
4. [x] **Respaldo cifrado externo real:** `lumaescommercial-prep-20261217-155000.box` (`1595` B) exportado, verificado y copiado a `G:\Mi unidad\RespaldosLumaes\` con clave custodiada fuera de Drive/Papelera (`F10.2B.2B.2`).
5. [x] **Publicación Cloudflare en ventana autorizada:** túnel `lumaes-commercial` creado e importado (`InstallTunnelJson`), DNS `manager`/`api` activos, Cloudflare Access + Google + TOTP MFA obligatorio, Cache Bypass, WAF Rate Limit (`120 POST / 10 s`) y `TunnelUp` activo con `4` enlaces QUIC (`dfw08`/`dfw06`/`qro02`).
6. [x] **Validaciones externas públicas y móviles:** comprobadas por HTTPS automatizado y por el propietario en PC + teléfono celular mostrando `Preparación` con botón `Conectar` deshabilitado (`sessions=2`, `ZERO_ACTIVITY`).

## 2. Bloqueos deliberados mantenidos

- Sin inicio de **F10.2B.3** (OAuth real / `AUTORIZACION_PUNTUAL`), sin `Client Secret` real, sin consultas a ventas, mensajes ni renovaciones, y sin activación de `F13.3` ni eliminación de `market_disabled`.
- Sin contratación de VPS (Alternativa B documentada y dimensionada para migración posterior).
- Sin limpieza Docker ejecutada (`lumaaudit*`, build cache `21.16 GB` e imágenes huérfanas `31.61 GB` quedaron inventariadas únicamente para autorización futura).

## 3. Limitaciones técnicas y deuda operativa conocida

- **Plan Free de Cloudflare WAF:** permite 1 sola regla Rate Limiting basada únicamente en `ip.src`; adicionalmente, si **Bot Fight Mode** global está activado, Cloudflare no permite saltarlo mediante Custom Skip Rule en el plan Free. Dado que Mercado Libre tampoco provee firma HMAC ni lista estática de IPs garantizada en estos tópicos, un abuso con miles de `_id` sintéticos distintos sigue limitado en última instancia por el techo duro SQL de `256 MiB` (`preserve()`).
- **Prueba pasiva UDP `7844`:** `Test-NetConnection` comprobó conectividad TCP `7844` y `443`; el protocolo QUIC/UDP `7844` se valida al arrancar por primera vez `cloudflared` (contando con fallback automático TCP HTTP/2 `7844`).
- **Memoria WSL2 compartida:** sin `.wslconfig`, WSL2 asigna `15.57 GiB` compartidos con `jboss81`, `guacamole` y stacks locales; mantener apagados `lumaui102`/`lumareg102` y proyectos de auditoría cuando corra `lumaescommercial`.
- **Conteo en matriz visual (`f12-visual.cjs`):** la ejecución final en `lumaaudit141` reportó `results 60 0 51 0` (las `60` comprobaciones visuales de escritorio/móvil y temas claros/oscuros con `0` fallos sobre `51` respuestas HTTP 200 medidas en esa pasada).
