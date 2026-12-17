# F10.2B.2B · Procedimientos de corte de emergencia (`STOP`) y reversión

Mecanismos inmediatos implementados en [commercial-control.ps1](file:///D:/Desarrollo/LumaesManager/scripts/commercial-control.ps1), [admin.cjs](file:///D:/Desarrollo/LumaesManager/infrastructure/commercial/admin.cjs) y [compose.commercial.tunnel.yaml](file:///D:/Desarrollo/LumaesManager/infrastructure/docker/compose.commercial.tunnel.yaml), conservando intactos `rem.lumaes.store`, `Guacamole`, `lumaf12local` y los volúmenes de datos.

## 1. Corte de emergencia total en Windows (`EmergencyStop`)

```powershell
.\scripts\commercial-control.ps1 -Action EmergencyStop
```

Ejecuta en secuencia ordenada:
1. Detiene `connector` (`lumaes-commercial`) cortando inmediatamente el ingreso desde Cloudflare Edge sin alterar `cloudflared` (`guacamole_default` / `rem.lumaes.store`).
2. Ejecuta `migrate stop` (`admin.cjs stop`) en PostgreSQL:
   - `stopped = true`, `mode = 'DESHABILITADO'`, `generation = generation + 1`;
   - todos los `flows` no revocados pasan a `revoked` con `tokens = NULL`, `kid = NULL`, `code = NULL`, `verifier = NULL`, `reason = 'stop'`;
   - todas las sesiones `panel_sessions` pasan a `revoked = true`;
   - registra evento `stop` (`owner_stop`) en `journal`;
   - **conserva intacta** toda la tabla `notices` y auditoría `api_audit`.
3. Detiene los servicios `proxy`, `web` y `api` sin borrar ningún volumen (`--volumes` prohibido).

## 2. Reversión granular sin pérdida de datos

| Escenario | Comando seguro | Efecto |
|---|---|---|
| Cerrar exposición pública manteniendo pila interna | `.\scripts\commercial-control.ps1 -Action TunnelDown` | Detiene y remueve únicamente el contenedor `connector`; `pgdata`, claves y `proxy` no se borran |
| Detener todo `lumaescommercial` | `.\scripts\commercial-control.ps1 -Action Down` | Detiene todos los contenedores comerciales conservando **el 100 %** de los volúmenes |
| Revocación externa en Mercado Libre | Cuenta vendedora ML → **Seguridad → Mis aplicaciones conectadas** | Revoca la app `1932960715884204` (`Lumaes Manager`) en el proveedor; necesario además del `STOP` local |

## 3. Comportamiento ante reinicios y límites documentados

- Al tener `restart: "no"` en todos los contenedores comerciales (incluido `connector`), un apagado o reinicio de Docker Desktop **no reactiva el sistema ni el túnel automáticamente**, y tras un `STOP` la tabla `installation` nunca se reactiva sola.
- Ventana residual conocida: las comprobaciones de `oauth.change()` y `egress.cjs` protegen cualquier intercambio concurrente en vuelo, pero la coordinación distribuida multi-instancia de `F13.5`/`F13.7` sigue fuera del alcance de esta actividad.
