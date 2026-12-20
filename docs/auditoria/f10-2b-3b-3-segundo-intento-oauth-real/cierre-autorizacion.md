# Cierre normal de autorización y detención del mediador (`Secciones 22 y 23`)

Antes de recrear o detener contenedores se capturaron los logs saneados de `api`, `web` y `egress` y se verificó la base comercial en PostgreSQL.

## Secuencia ejecutada (`con superposición $ov`)

1. **`CloseAuthWindow`:**
   - Comando: `powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\scripts\commercial-control.ps1 -Action CloseAuthWindow -ProjectName lumaescommercial -ExtraComposeFiles @($ov)`
   - Salida verificada: `{"mode":"PREPARACION","generation":1,"stopped":false,"heldFlows":0}` · `Ventana puntual cerrada normalmente (PREPARACION restaurada conservando tokens en cuarentena y sin incrementar generation).`
   - No se utilizó `EmergencyStop`.
2. **`VerifyClosed` y comprobación post-cierre:**
   - Cero puertos comerciales publicados (`Ports={}` en `api`, `web`, `proxy`, `receiver`, `egress`, `connector`; `postgres`/`redis` solo red interna) y `ML_MODE=PREPARACION`.
   - `api`, `web` y `egress` confirmados en `sha256:a965c2422c786f3bcfd76d6b971e58cab1e8c08477fc68691272caa27f5896d4`.
   - `CONTINUITY_POST_CLOSE_OK` sobre los 5 servicios protegidos.
   - Captura de filtro saneado antes de `EgressDown`: cero nuevas alertas (`LOG_REGEX_api=`, `LOG_REGEX_egress=`).
3. **`EgressDown`:**
   - Comando: `powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\scripts\commercial-control.ps1 -Action EgressDown -ProjectName lumaescommercial -ExtraComposeFiles @($ov)`
   - Salida verificada: `lumaescommercial-egress-1` detenido y removido sin eliminar volúmenes (`lumaescommercial_egresskey` y base PostgreSQL intactos).
4. **Verificación final tras `EgressDown`:**
   - `VerifyClosed` + `Status`: 7 servicios comerciales en ejecución y saludables (`connector` activo con túnel registrado), 0 puertos comerciales publicados, `ML_MODE=PREPARACION`, `api` y `web` en `lumaescommercial:f10-2b-3b-2a` (`sha256:a965c242...`) y `CONTINUITY_FINAL_OK`.
