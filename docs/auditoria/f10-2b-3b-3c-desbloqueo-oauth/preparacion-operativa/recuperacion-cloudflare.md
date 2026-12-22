# Recuperación de Cloudflare Tunnel — NO EJECUTADA (Sección 15)

## 1. Estado actual

**NO EJECUTADA.** `lumaescommercial-connector-1` permanece en `Exited (255)` conservando el volumen `lumaescommercial_tunnelkey` y su montaje `:ro` a `tunnel.yml`. No se modificó DNS, túneles ni configuración externa.

## 2. Procedimiento preparado (solo tras `VerifyClosed` y autorización expresa)

```powershell
.\scripts\commercial-control.ps1 `
  -Action TunnelUp `
  -ProjectName lumaescommercial `
  -ExtraComposeFiles @($id3c)
```

Verificaciones posteriores requeridas cuando el propietario autorice ejecutarlo:
1. Estado conectado de `lumaescommercial-connector-1` y protocolo QUIC en logs sin errores de credenciales.
2. En acceso externo autenticado a `manager.lumaes.store` (tras Cloudflare Access + sesión `OWNER`), confirmar interfaz en `PREPARACION` con botón de conexión deshabilitado (`0` ventanas OAuth abiertas).
3. En `api.lumaes.store`, confirmar respuesta cerrada (`404` en raíz) sin iniciar flujos OAuth.
4. Confirmar que servicios ajenos (`rem.lumaes.store`, contenedor `cloudflared` ajeno, `Guacamole`, `JBoss`, `postgres18`) permanecen intactos.
