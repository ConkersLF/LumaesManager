# F10.2B.3B.1 · Autorización futura del propietario

Requiere pasos 1–7 de [despliegue](procedimiento-despliegue.md). Tener preparados cierre e [incidencias](procedimiento-ante-errores.md). Tanto apertura como cierre modifican primero la base y recrean egress, api y web. Un fallo parcial requiere verificar ambos estados.

8. Abra una sola ventana y confirme AUTORIZACION_PUNTUAL, generación 1, expiresAt a 600 segundos y las tres imágenes auditadas.

~~~powershell
 .\scripts\commercial-control.ps1 -Action OpenAuthWindow -WindowTtlSec 600 -ProjectName lumaescommercial
docker inspect lumaescommercial-api-1 lumaescommercial-web-1 lumaescommercial-egress-1 --format "{{.Name}} Image={{.Image}} StartedAt={{.State.StartedAt}}"
~~~

9. En Chrome, pase Access y MFA en https://manager.lumaes.store/integracion/mercadolibre y entre como propietario. Pulse Autorizar puntual. En auth.mercadolibre.com.mx confirme la cuenta vendedora correcta y permisos. Apruebe personalmente. No copie la URL del callback.
10. Tras el retorno por api.lumaes.store/auth/mercadolibre/callback y la página continue, pulse Continuar en Lumaes y Confirmar canje una sola vez.
11. Exija «Cuenta en cuarentena · Identidad validada» y coincidencia exacta del vendedor. El inicio debe quedar inactivo.
12. Compruebe custodia y presupuesto. Se ajustó la proyección del paso 10 de la guía para evitar imprimir identidad y comillas anidadas.

~~~powershell
docker compose -p lumaescommercial -f infrastructure/docker/compose.commercial.yaml -f infrastructure/docker/compose.commercial.windows.yaml run --no-deps --rm -T --entrypoint node migrate -e "const {loadSecrets,db}=require('/workspace/commercial/common.cjs');const b=loadSecrets('admin');const p=db('postgres',b.postgres);Promise.all([p.query('SELECT status,scope,generation,identity_id=(SELECT seller FROM public.installation) AS matches FROM public.flows'),p.query('SELECT status,token_calls,me_calls,close_reason FROM public.auth_windows ORDER BY opened_at DESC LIMIT 1')]).then(([f,w])=>{console.log(JSON.stringify({flows:f.rows,window:w.rows}));return p.end();});"
~~~

Exija un flujo held, matches=true, generación 1, read y offline_access con write opcional, sin extras, token_calls=1 y me_calls=1. Cualquier diferencia activa el procedimiento de errores.

13. Antes de cerrar conserve evidencia saneada si hubo incidente (paso 14). Cierre sin esperar el vencimiento. Exija PREPARACION, generación 1, stopped=false y heldFlows=1 en caso de éxito.

~~~powershell
 .\scripts\commercial-control.ps1 -Action CloseAuthWindow -ProjectName lumaescommercial
 .\scripts\commercial-control.ps1 -Action VerifyClosed -ProjectName lumaescommercial
~~~

14. Capture evidencia **antes de cada recreación o retirada** si corresponde. Consulte localmente y transcriba solo hora, operación, estado, duración y motivo normalizado. Excluya datos personales, cabeceras, cuerpos, URL completas y códigos. No exporte salida bruta.

~~~powershell
docker logs lumaescommercial-egress-1 --timestamps
docker logs lumaescommercial-api-1 --tail 100 --timestamps
~~~

15. Detenga y retire solo el contenedor egress. Compruebe el cierre y continuidad de los cinco servicios.

~~~powershell
 .\scripts\commercial-control.ps1 -Action EgressDown -ProjectName lumaescommercial
 .\scripts\commercial-control.ps1 -Action VerifyClosed -ProjectName lumaescommercial
 .\scripts\commercial-control.ps1 -Action Status -ProjectName lumaescommercial
~~~

16. Confirme el consumo. La guía original pide created_at. schema.sql y la consulta local confirman que corresponde at.

~~~powershell
docker compose -p lumaescommercial -f infrastructure/docker/compose.commercial.yaml -f infrastructure/docker/compose.commercial.windows.yaml run --no-deps --rm -T --entrypoint node migrate -e "const {loadSecrets,db}=require('/workspace/commercial/common.cjs');const b=loadSecrets('admin');const p=db('postgres',b.postgres);p.query('SELECT id,operation,method,normalized_path,http_status,block_reason,duration_ms,at FROM public.api_audit ORDER BY id').then(r=>{console.log(JSON.stringify(r.rows));return p.end();});"
~~~

Desde la línea base vacía, éxito requiere exactamente oauth_exchange POST /oauth/token con authorization_code y users_me GET /users/me, en ese orden, ambos 200 sin bloqueo. Ninguna renovación, venta, mensaje u otra operación. Contrastar con contadores y posibles fallbacks. Una fila ausente no descarta envío remoto.

17. Complete [respaldo cifrado y verificación](respaldo-posterior-oauth.md).
