# F10.2B.2B.1 · Instrucciones para el propietario

**No hay nada que repetir para recuperar la instalación.** No volver a ejecutar Provision. El instalador original terminó las escrituras y ya se completó la verificación pendiente. No introducir otra vez la contraseña OWNER ni el identificador del vendedor.

Si posteriormente se necesita volver a comprobar la misma instalación inicial sin haber activado otros servicios, el comando opcional es el siguiente.

~~~powershell
Set-Location -LiteralPath 'D:\Desarrollo\LumaesManager'
powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\scripts\commercial-provision.ps1 -Action VerifyProvision
~~~

Debe devolver código 0, POSIX_OK y READ_ONLY_OK. Si devuelve error, conservar el estado y comunicar solo la categoría de fallo. No recrear volúmenes ni modificar permisos. El siguiente paso separado será autorizar el primer respaldo comercial cifrado. No se ha realizado en esta intervención.
