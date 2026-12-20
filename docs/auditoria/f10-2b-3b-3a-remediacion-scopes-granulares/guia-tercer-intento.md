# F10.2B.3B.3A · Guía futura · F10.2B.3B.4

**NO-GO.** No ejecutar para explorar permisos. Antes se requiere acreditar con evidencia privada el conjunto externo aplicable, verificar su compatibilidad en el laboratorio y obtener autorización del propietario. Si el contrato es granular, detenerse hasta implementar y auditar su correspondencia exacta. Esta imagen clasifica esas familias sin habilitarlas. PowerShell 5.1 privado, sin transcripción. Ejecutar línea por línea, detener ante errores y tener listo el cierre antes de abrir.

## 1. Revocación y controles previos

Desde la cuenta vendedora usada en el segundo intento, el propietario entra personalmente en Mercado Libre → Mi cuenta → Seguridad → Aplicaciones conectadas, revoca Lumaes Manager y confirma que dejó de tener acceso. Si no puede verificarlo, mantener el bloqueo. Sin tocar DevCenter ni compartir capturas. Reconfirmar el vendedor.

~~~powershell
Set-Location D:\Desarrollo\LumaesManager
 .\scripts\commercial-control.ps1 -Action Status -ProjectName lumaescommercial
 .\scripts\commercial-control.ps1 -Action VerifyClosed -ProjectName lumaescommercial
 .\scripts\commercial-provision.ps1 -Action VerifyClientSecret -ProjectName lumaescommercial
 .\scripts\commercial-provision.ps1 -Action VerifyEgress -ProjectName lumaescommercial
$imagen = 'lumaescommercial:f10-2b-3b-3a'
$sha = 'sha256:c02c93f4c889e42429c32d4f26e7817666626759623e212ed7c17356ef8c53b5'
if ((docker image inspect $imagen --format '{{.Id}}') -cne $sha) { throw 'Imagen distinta' }
$preservar = @('postgres','redis','receiver','proxy','connector') | ForEach-Object { "lumaescommercial-$_-1" }
$antes = docker inspect @preservar --format '{{.Name}} {{.Id}} {{.State.StartedAt}}'
if ($LASTEXITCODE -ne 0 -or @($antes).Count -ne 5) { throw 'Continuidad no acreditada' }
~~~

Exigir PREPARACION, generación 1, stopped=false, cero puertos, CLIENT_SECRET_OK y EGRESS_FILES_OK. No reinstalar secreto, ejecutar Provision ni AddEgress. Conservar las variables en la misma sesión.

## 2. Lectura local

El auxiliar migrate ejecuta únicamente Node con consultas SELECT. Anotar en privado el máximo id. Verificar dos rejected sin custodia, dos ventanas consumed 1/0 y cuatro filas históricas, con dos respuestas externas y ninguna consulta de identidad. No borrar ni reiniciar contadores.

~~~powershell
function Show-LumaesOAuthSummary {
@'
const {loadSecrets,db}=require('/workspace/commercial/common.cjs');
const p=db('postgres',loadSecrets('admin').postgres);
(async()=>{
 for(const sql of [
 'SELECT mode,generation,stopped FROM installation',
 'SELECT status,reason,scope IS NOT NULL AS has_scope,identity_id=(SELECT seller FROM installation) AS matches,tokens IS NOT NULL AS custody FROM flows ORDER BY updated',
 'SELECT status,token_calls,me_calls,close_reason FROM auth_windows ORDER BY opened_at DESC LIMIT 2',
 'SELECT id,at,operation,method,component,http_status,block_reason,attempt FROM api_audit ORDER BY id'
 ]) console.log((await p.query(sql)).rows);
})().catch(()=>{console.error('Consulta fallida');process.exitCode=1}).finally(()=>p.end());
'@ | docker compose -p lumaescommercial -f infrastructure/docker/compose.commercial.yaml -f infrastructure/docker/compose.commercial.windows.yaml run --no-deps --rm -T --entrypoint node migrate -
if ($LASTEXITCODE -ne 0) { throw 'Consulta fallida' }
}
Show-LumaesOAuthSummary
~~~

## 3. Despliegue selectivo

Compose conserva la etiqueta anterior. Usar la nueva superposición del repositorio en todas las recreaciones. No mezclar con el archivo de 3B.2A. Si se omite el parámetro ExtraComposeFiles, el script puede volver a la imagen base. No cambiar 2a ni usar Up general. EgressUp puede reconciliar API. Apertura y cierre recrean los tres servicios. Comprobar imagen y continuidad tras cada transición.

~~~powershell
$ov = (Resolve-Path 'infrastructure/docker/compose.commercial.3b3a.yaml').Path
docker compose -p lumaescommercial -f infrastructure/docker/compose.commercial.yaml -f infrastructure/docker/compose.commercial.windows.yaml -f infrastructure/docker/compose.commercial.egress.yaml -f infrastructure/docker/compose.commercial.egress.windows.yaml -f $ov --profile prepare --profile egress config --images
 .\scripts\commercial-control.ps1 -Action EgressUp -ProjectName lumaescommercial -ExtraComposeFiles @($ov)
docker compose -p lumaescommercial -f infrastructure/docker/compose.commercial.yaml -f infrastructure/docker/compose.commercial.windows.yaml -f infrastructure/docker/compose.commercial.egress.yaml -f infrastructure/docker/compose.commercial.egress.windows.yaml -f $ov --profile prepare --profile egress up -d --no-deps --force-recreate --wait api web
 .\scripts\commercial-control.ps1 -Action VerifyClosed -ProjectName lumaescommercial
function Test-LumaesContinuity {
$ahora = docker inspect @preservar --format '{{.Name}} {{.Id}} {{.State.StartedAt}}'
if ($LASTEXITCODE -ne 0 -or (Compare-Object $antes $ahora)) { throw 'Cambio en servicio protegido' }
}
function Test-LumaesImages {
foreach ($n in 'api','web','egress') {
if ((docker inspect "lumaescommercial-$n-1" --format '{{.Image}}') -cne $sha) { throw "Imagen distinta en $n" }
}
Test-LumaesContinuity
}
Test-LumaesImages
~~~

## 4. Ventana única

~~~powershell
 .\scripts\commercial-control.ps1 -Action OpenAuthWindow -WindowTtlSec 600 -ProjectName lumaescommercial -ExtraComposeFiles @($ov)
Test-LumaesImages
~~~

Confirmar AUTORIZACION_PUNTUAL y 600 segundos. En Chrome con Access, MFA y OWNER abrir https://manager.lumaes.store/integracion/mercadolibre. Pulsar Autorizar puntual, verificar vendedor y dar consentimiento nuevo. Tras callback, Continuar en Lumaes y Confirmar canje una sola vez con el código nuevo. Nunca reutilizar el anterior, recargar ni copiar la URL. Confirmar la identidad en cuarentena y ejecutar Show-LumaesOAuthSummary. Exigir ventana 1/1, held nuevo con matches y custody verdaderos, read y offline_access con write opcional. Preservar el rechazo anterior.

## 5. Cierre incluso ante rechazo

Conservar evidencia saneada antes de recrear y repetir captura antes de retirar si procede. Registrar hora, categoría, estado y duración. El filtro imprime solo categorías fijas.

~~~powershell
foreach ($n in 'api','egress') {
docker logs "lumaescommercial-$n-1" --since 15m 2>&1 | ForEach-Object {
[regex]::Matches([string]$_,'scope_(omitted|empty|invalid_type|invalid_format|too_long|duplicate|unexpected|missing)|api_audit_fallback|oauth_custody_fallback|upstream_timeout').Value
}
}
 .\scripts\commercial-control.ps1 -Action CloseAuthWindow -ProjectName lumaescommercial -ExtraComposeFiles @($ov)
 .\scripts\commercial-control.ps1 -Action VerifyClosed -ProjectName lumaescommercial
Test-LumaesImages
 .\scripts\commercial-control.ps1 -Action EgressDown -ProjectName lumaescommercial -ExtraComposeFiles @($ov)
 .\scripts\commercial-control.ps1 -Action VerifyClosed -ProjectName lumaescommercial
Test-LumaesContinuity
Show-LumaesOAuthSummary
~~~

Ante fallo del cierre detener egreso, verificar y escalar. No usar EmergencyStop como cierre ordinario. Confirmar PREPARACION, generación 1, stopped=false y custodia conservada.

## 6. Conciliación y respaldo

Aplicar [criterio de consumo](separacion-permisos-internos.md) a id posteriores al máximo anotado. Éxito esperado en ventana nueva — dos respuestas externas 200, canje e identidad, y dos observaciones internas. Acumulado esperado — cuatro respuestas externas (tres POST y un GET) y ocho filas totales sin incidencias. Ante timeout, fallback, discrepancia, identidad errónea o rechazo, bloquear, conciliar y revocar personalmente todo grant sin custodia utilizable. No reintentar.

Si hay rechazo semántico tras un nuevo canje, cerrar primero y verificar PREPARACION. El administrador autenticado de Docker podrá revisar localmente durante siete días, sin compartir la salida, con el auxiliar de solo lectura de la imagen nueva. No ejecutar en una sesión grabada. Comprobar el SHA otra vez.

~~~powershell
if ((docker image inspect $imagen --format '{{.Id}}') -cne $sha) { throw 'Imagen distinta' }
$review = Join-Path $env:TEMP ('review-' + [guid]::NewGuid().ToString() + '.yaml')
"services:`n  migrate: {image: $imagen, pull_policy: never}" | Set-Content -LiteralPath $review -Encoding ascii
docker compose -p lumaescommercial -f infrastructure/docker/compose.commercial.yaml -f infrastructure/docker/compose.commercial.windows.yaml -f $review run --no-deps --rm -T --entrypoint node migrate /workspace/commercial/scope-review.cjs
~~~

No existe reanudación de credenciales. Contrastar nombres saneados con evidencia oficial y conservar fuera del intercambio. Si solo hay huellas opacas, solicitar aclaración al proveedor. No reabrir ventana.

Solo tras éxito, en consola local privada, guardar la nueva clave de recuperación separada del archivo. No introducir el Client Secret.

~~~powershell
.\scripts\commercial-backup.ps1 -Action GenerateKey -ProjectName lumaescommercial
$ruta = 'D:\RespaldosLumaes\lumaescommercial-post-oauth-' + (Get-Date -Format 'yyyyMMdd-HHmmss') + '.box'
if (Test-Path $ruta) { throw 'Destino ocupado' }
.\scripts\commercial-backup.ps1 -Action Backup -ProjectName lumaescommercial -DestinationPath $ruta
.\scripts\commercial-backup.ps1 -Action Verify -ProjectName lumaescommercial -DestinationPath $ruta
~~~

Exigir restored, formato 2, generación 1 y un held descifrable. Guardar copia cifrada externa verificada con clave separada. No iniciar renovación ni operaciones comerciales.
