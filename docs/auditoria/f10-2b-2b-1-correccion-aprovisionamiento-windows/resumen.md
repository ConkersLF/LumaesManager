# F10.2B.2B.1 · Aprovisionamiento verificado

El error ocurrió en la comprobación final de permisos, después del alta inicial, el arranque de PostgreSQL y la aplicación de migrate y guard. Se reprodujo el fallo con Windows PowerShell 5.1 y se eliminó la dependencia de sh -c y stat.

VerifyProvision terminó correctamente en dos ejecuciones sobre lumaescommercial con código 0. La comparación en memoria que abarcó la segunda ejecución confirmó igualdad de los archivos de custodia, configuración y OWNER. No fue necesario ejecutar reanudación con escrituras. No repetir Provision.

Estado observado PREPARACION, STOP sin activar, generación 1, cliente diferido y tablas de actividad vacías. Solo PostgreSQL estaba activo, sano y sin puertos publicados. Se conservan los volúmenes. No se creó respaldo ni se iniciaron servicios comerciales adicionales. La siguiente decisión corresponde al propietario. Ver [instrucciones](instrucciones-propietario.md).
