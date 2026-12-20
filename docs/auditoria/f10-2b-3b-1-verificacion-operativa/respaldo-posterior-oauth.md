# F10.2B.3B.1 · Recuperación y respaldo posterior

Metadatos del archivo lumaescommercial-prep-20261217-155000.box en D:\RespaldosLumaes y G:\Mi unidad\RespaldosLumaes. Ambos 1 595 bytes, modificación local 17/12/2026 15:50:50. Se comprobó la entrada local de Drive. Sin abrir ni copiar el respaldo, sin verificar contenido, sincronización remota o clave. El respaldo inicial precede al secreto y a los tokens y no permite recuperar automáticamente lo incorporado después.

Paso 17 futuro. Tras cierre confirmado y egreso detenido, mantenga PostgreSQL activo. En PowerShell 5.1 privado desde la raíz, sin grabación ni chat, genere una clave independiente y guárdela directamente en una caja fuerte separada. Use una ruta externa nueva. Conserve la misma variable en la sesión y use la clave exclusivamente en las solicitudes locales.

~~~powershell
.\scripts\commercial-backup.ps1 -Action GenerateKey -ProjectName lumaescommercial
$ruta = 'D:\RespaldosLumaes\lumaescommercial-post-oauth-' + (Get-Date -Format 'yyyyMMdd-HHmmss') + '.box'
if (Test-Path -LiteralPath $ruta) { throw 'Destino ocupado' }
.\scripts\commercial-backup.ps1 -Action Backup -ProjectName lumaescommercial -DestinationPath $ruta
.\scripts\commercial-backup.ps1 -Action Verify -ProjectName lumaescommercial -DestinationPath $ruta
~~~

Backup incluye comprobación y Verify valida la restauración temporal aislada y descifrado de held. Exija restored, format=2, PREPARACION, generación 1, un flujo held y avisos concordantes. No ejecutar Rehydrate. Ante fallo conserve ambas versiones y bloquee el avance. Tras éxito copie solo el .box cifrado al Drive privado, confirme sincronización y compruebe la copia con Verify indicando su ruta externa. Conserve la clave por separado.
