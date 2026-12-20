# F10.2B.3B.1 · Despliegue futuro de F10.2B.3B.2

Solo tras autorización expresa. PowerShell 5.1 privado, sin transcripción. Ejecute línea por línea. Deténgase ante error, salida inesperada o código distinto de cero. No ejecute bloques posteriores por inercia.

1. Complete [la comparación de vendedor](validacion-seller-id.md).
2. Verifique el estado y guarde localmente los tiempos de arranque de los cinco servicios a preservar.

~~~powershell
Set-Location D:\Desarrollo\LumaesManager
 .\scripts\commercial-control.ps1 -Action Status -ProjectName lumaescommercial
 .\scripts\commercial-control.ps1 -Action VerifyClosed -ProjectName lumaescommercial
docker inspect lumaescommercial:2a --format "Id={{.Id}} Created={{.Created}}"
docker inspect lumaescommercial-postgres-1 lumaescommercial-redis-1 lumaescommercial-receiver-1 lumaescommercial-proxy-1 lumaescommercial-connector-1 --format "{{.Name}} {{.Id}} {{.State.StartedAt}}"
docker volume inspect lumaescommercial_egresskey
docker ps -a --filter volume=lumaescommercial_egresskey
docker compose -p lumaescommercial -f infrastructure/docker/compose.commercial.yaml -f infrastructure/docker/compose.commercial.windows.yaml -f infrastructure/docker/compose.commercial.egress.yaml -f infrastructure/docker/compose.commercial.egress.windows.yaml --profile install config --hash postgres
docker inspect lumaescommercial-postgres-1 --format "{{json .Config.Labels}}" | ConvertFrom-Json | Select-Object -ExpandProperty 'com.docker.compose.config-hash'
~~~

Exija [estado inicial](estado-comercial.md), imagen sha256:e703a7966c10d1726bb23140c13e1f7e1fb391ae58b853e381d67ca6f3181871, volumen existente, vacío y libre. Los dos hashes Compose de postgres coincidieron en esta revisión (a28914effffe9ac2f5848a4ff732202cd329cc42a54b99101c1dd8c792035bc4). Si hay deriva de configuración, imagen o volumen, detenerse. Mantenga la etiqueta inmóvil durante todo el procedimiento.

3. Introduzca el secreto únicamente en la solicitud oculta local del primer script. Ambos usan auxiliares temporales sin recrear servicios. Exija CLIENT_SECRET_OK. La comprobación local no acredita aceptación remota.

~~~powershell
 .\scripts\commercial-provision.ps1 -Action InstallClientSecret -ProjectName lumaescommercial
 .\scripts\commercial-provision.ps1 -Action VerifyClientSecret -ProjectName lumaescommercial
~~~

4. Egreso aditivo. AddEgress instala material mTLS, pide a Compose que garantice postgres en ejecución y aplica upgrade_v3 con el rol del mediador y las guardas. Ese up podría recrear PostgreSQL ante deriva. VerifyEgress comprueba archivos. Exija EGRESS_FILES_OK y continuidad de los cinco servicios.

~~~powershell
 .\scripts\commercial-provision.ps1 -Action AddEgress -ProjectName lumaescommercial
 .\scripts\commercial-provision.ps1 -Action VerifyEgress -ProjectName lumaescommercial
~~~

5. EgressUp inicia egress y reconcilia API en PREPARACION. Puede recrear API.

~~~powershell
 .\scripts\commercial-control.ps1 -Action EgressUp -ProjectName lumaescommercial
~~~

6. Recree solo API y web, sin dependencias.
7. Verifique estado cerrado y los tres identificadores completos. Repita la inspección de los cinco servicios del paso 2 tras cada cambio y al cerrar. Deben conservar ID y StartedAt.

~~~powershell
docker compose -p lumaescommercial -f infrastructure/docker/compose.commercial.yaml -f infrastructure/docker/compose.commercial.windows.yaml -f infrastructure/docker/compose.commercial.egress.yaml -f infrastructure/docker/compose.commercial.egress.windows.yaml --profile prepare --profile egress up -d --no-deps --force-recreate --wait api web
 .\scripts\commercial-control.ps1 -Action VerifyClosed -ProjectName lumaescommercial
docker inspect lumaescommercial-api-1 lumaescommercial-web-1 lumaescommercial-egress-1 --format "{{.Name}} Image={{.Image}} StartedAt={{.State.StartedAt}}"
~~~

Los tres deben coincidir con la huella completa del paso 2. Solo entonces continúe en [autorización](procedimiento-autorizacion-real.md).
