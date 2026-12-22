# Estado comercial final observado y detención final de Egress (Secciones 22 y 23)

## 1. Estado observado en `lumaescommercial` al concluir esta sesión

- **Contenedores (`7`):** `lumaescommercial-api-1`, `lumaescommercial-web-1`, `lumaescommercial-proxy-1`, `lumaescommercial-receiver-1`, `lumaescommercial-postgres-1`, `lumaescommercial-redis-1`, `lumaescommercial-connector-1` -> todos sin cambios (`Exited (255)` desde `2026-12-21T14:22:44Z`, imágenes actuales en `:2a` / `postgres:18` / `redis:7.4` / `cloudflared`).
- **Volúmenes (`10`):** todos intactos; `lumaescommercial_egresskey` inexistente.
- **Estado `egress`:** detenido / no aprovisionado.
- **Presupuesto comercial ejercido:** **0** canjes `/oauth/token`, **0** consultas `/users/me`, **0** renovaciones, **0** consultas de ventas/mensajes/envíos, agentes `F13` desactivados y `market_disabled` vigente.

## 2. Procedimiento futuro para reactivar y detener Egress limpiamente (Sección 22)

Cuando posteriormente la instancia esté recuperada y `egress` aprovisionado, su encendido y apagado en estado cerrado deberá preservar exactamente los mismos overlays verificados:

```powershell
# Apagar egress al terminar verificaciones cerradas (preserva egresskey y custodia):
.\scripts\commercial-control.ps1 -Action EgressDown -ProjectName lumaescommercial -ExtraComposeFiles @($id3c)

# Volver a levantar egress más adelante conservando overlays (ej. si Alternativa A estuviera aprobada):
.\scripts\commercial-control.ps1 -Action EgressUp -ProjectName lumaescommercial -ExtraComposeFiles @($id3c, $rev3c)
```

No utilizar `EmergencyStop` como cierre normal ni eliminar volúmenes.
