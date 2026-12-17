# F13.1 · concurrencia integridad

Última ejecución completa de scripts/f131-proof.cjs. Se realizaron 17 rondas de seis tipos de carrera, 102 ciclos en total. Se cruzaron reserva y revocación, concesión y revocación, reserva y confirmación competidoras, cambio de generación, prueba firmada vencida frente a competidor e intentos obsoletos junto con revocación durante la confirmación.

|Medida|Resultado|
|---|---:|
|Reservas válidas en el ensayo completo|73|
|Efectos confirmados, incluido el ensayo sin web|35|
|Resoluciones de servicio positivas|108|
|Rechazos contados por el ayudante de ejecución|174|
|Conflictos administrativos y de trabajo contados|104|
|Concesiones y revocaciones en el tramo medido, incluida apertura y cierre|52 y 52|
|Efectos confirmados dentro del tramo de carreras|34|
|Trabajos únicos confirmados en ese tramo|34|
|Efectos fuera de vigencia, revocación o lease|0|
|Autorizaciones incorrectas observadas|0|
|Duplicaciones observadas|0|
|Actualizaciones perdidas observadas|0|
|Operaciones comerciales externas|0|

Los conflictos incluyen rechazos ya contados, por lo que las columnas no se suman. El recuento anterior de 35 incluye el trabajo independiente de la web. Se verificó un incremento de 102 revisiones antes del cierre, igualdad entre recibos y trabajos únicos y ausencia de confirmaciones posteriores al corte. En pruebas separadas se observó pg_locks antes de vencer una concesión o escribir STOP, sin usar un retraso como garantía de orden.

La primera aserción del arnés mezclaba REVOKED como motivo de denegación con revocaciones administrativas. Se corrigió el agrupamiento por actor y se repitió el ensayo. Los eventos administrativos llevan actor, mientras que el rechazo de ejecución conserva instancia. Se exigió comprobar ambos grupos. Los resultados informados pertenecen a una ejecución y no acumulan reintentos.

