# F10.2B.2B · Guía de migración futura desde Windows hacia VPS Ubuntu Server 24.04 LTS

Procedimiento completo y reversible para trasladar posteriormente `lumaescommercial` desde la **Alternativa A** (Windows Docker Desktop actual) hacia la **Alternativa B** (`4 vCPU`, `8 GB RAM`, `100 GB NVMe`, arquitectura `x86-64`, `Ubuntu Server 24.04 LTS`), sin contratar ni provisionar servidores durante esta actividad.

> **Advertencia sobre OAuth:** si en una etapa futura posterior ya existieran tokens reales en cuarentena, **no asumir** que seguirán siendo válidos indefinidamente ni ante errores del proveedor; si la ventana de corte excede la vigencia o se cambia de estado, planificar reautorización puntual controlada.

## 1. Preparación limpia del servidor Linux (Alternativa B)

1. Instalar Ubuntu Server 24.04 LTS `x86-64` con cifrado de disco, usuario no privilegiado, **UFW bloqueando todo ingreso público** a `22` (restringido a IP/VPN del propietario), `80`, `443`, `5432`, `6379` y `8443`, **Docker Engine** oficial + **Docker Compose plugin v2** y Python 3 para ejecutar [operator.py](file:///D:/Desarrollo/LumaesManager/infrastructure/commercial/operator.py).
2. Clonar exactamente la revisión aprobada del repositorio (comprobando `git rev-parse` y SHA-256 contra [revision-reproducible.md](file:///D:/Desarrollo/LumaesManager/docs/auditoria/f10-2b-2b-publicacion-controlada/revision-reproducible.md)).
3. Construir la imagen comercial limpia sin cache residual:
   ```bash
   docker compose -f infrastructure/docker/compose.commercial.yaml --profile install build provision
   ```
   *(En Ubuntu Linux se usa directamente `compose.commercial.yaml` portátil, sin necesidad de `compose.commercial.windows.yaml`.)*

## 2. Exportación final, corte único y exclusión de procesamiento simultáneo

Para evitar ejecución dual de receptores/OAuth o divergencia entre bases:
1. En Windows, ejecutar respaldo previo de control con `.\scripts\commercial-backup.ps1 -Action Backup -DestinationPath <ruta_cifrada_externa>`.
2. Ejecutar corte total y detención en Windows antes de tomar el snapshot definitivo:
   ```powershell
   .\scripts\commercial-control.ps1 -Action TunnelDown
   .\scripts\commercial-control.ps1 -Action EmergencyStop
   .\scripts\commercial-backup.ps1 -Action Backup -DestinationPath <ruta_final_migracion.box>
   .\scripts\commercial-control.ps1 -Action Down
   ```
3. Verificar SHA-256 del `.box` y transferir **únicamente** por canal cifrado al servidor Ubuntu (nunca junto con la clave base64url de 43 chars ni por Git).

## 3. Rehidratación, validación previa y cambio de origen en Cloudflare

1. En Ubuntu, restaurar con clave independiente y volúmenes nuevos limpios (`--defer-client` si aún sigue en `F10.2B.2B`, o ingresando el `Client Secret` si aplica):
   ```bash
   python3 infrastructure/commercial/operator.py rehydrate /ruta/externa/migracion.box --defer-client
   ```
2. Exportar o instalar las credenciales de Cloudflare Tunnel en `/keys/tunnel` (`tunnel.json` con `65532:65532 0400`) sin modificar la `Redirect URI` (`https://api.lumaes.store/auth/mercadolibre/callback`) ni la URL de notificaciones (`https://api.lumaes.store/webhooks/mercadolibre`).
3. Validar internamente en Linux antes de abrir tráfico (`curl`/Docker health mTLS de `web`, `api`, `receiver`, `proxy`, verificar `notices` e `installation`).
4. Conectar el túnel en Linux (`docker compose -f infrastructure/docker/compose.commercial.yaml -f infrastructure/docker/compose.commercial.tunnel.yaml --profile prepare --profile tunnel up -d --wait`) y actualizar o conmutar únicamente el conector del túnel `lumaes-commercial` verificando recepción de HTTP `403` en `prepare`/`callback` (`PREPARACION`) y panel en `manager.lumaes.store`.

## 4. Reversión ante fallo en la ventana de corte

Como Windows conservó sus volúmenes intactos (`Down` sin borrar datos), si el VPS presentara algún fallo durante el cambio:
1. Detener el conector en el VPS (`docker compose ... --profile tunnel stop connector`).
2. En Windows, reactivar el stack y su conector mientras se conserva la base original sin alteraciones en Mercado Libre ni pérdida de historial previo.
