# F10.2B.3B.1 · Validación del vendedor

La mención «en real» en auditoria-egreso.md clasifica incorrectamente un literal sintético. Se encuentra en la rama synthetic de infrastructure/commercial/provision.cjs y en pruebas como verify-provision.test.cjs y commercial-environment.test.ts. Difiere del valor aprovisionado. El vendedor comercial tiene formato decimal válido, coincide literalmente entre installation y las configuraciones de api, web, receiver y proxy, y la aplicación coincide con la prevista. Esto demuestra coherencia interna. La titularidad aún debe confirmarla el propietario.

1. Obtenga de un registro fiable propio de la cuenta vendedora el ID de usuario, distinto del ID de aplicación. Sin API, capturas, transcripción ni chat.
2. En consola local privada compare como texto con el valor aprovisionado. Esta lectura de la configuración existente imprime solo el resultado. No introduzca contraseñas.

~~~powershell
$esperado = Read-Host 'ID de vendedor de su registro privado'
if ($esperado -notmatch '^[1-9][0-9]{0,19}$') { throw 'Formato incorrecto' }
$esperado | docker exec -i lumaescommercial-api-1 node -e "const fs=require('fs');const s=JSON.parse(fs.readFileSync('/run/secrets/config')).seller;console.log(s===fs.readFileSync(0,'utf8').trim()?'COINCIDE':'DETENER')"
Remove-Variable esperado
~~~

3. Exija COINCIDE y salida correcta. Si falta evidencia o hay diferencia, bloquear antes del secreto. Revisar cuenta, aplicación y registro original. Si persiste, preservar instalación y respaldo, abrir una intervención separada para corrección controlada de la vinculación con ensayo aislado, reversión y autorización expresa. Nunca editar SQL o archivos de claves a mano ni repetir Provision. Revalidar todos los enlaces antes de reconsiderar.
