# F12.6.1 · concurrencia idempotencia

F09 procesó 400 entregas en 100 ciclos, 300 únicas y 100 duplicadas, sin regresiones. F11.2 ejecutó 200 llamadas con 100 decisiones únicas. F11.3 usó 200 consumidores para 100 trabajos. F12.2 pasó 100 ciclos de dos editores. F12.3 obtuvo 50 persistencias y 50 conflictos en 100 intentos y cero falsos vigentes.

F12.4 completó 100 carreras de trabajo con 114 confirmaciones, 72 conflictos y 14 replays. Se ejercitaron versión y fingerprint, aprobación, liberación, producción, reposición y recibos históricos. El flujo de Windows repitió una aprobación equivalente y rechazó una nueva con la versión consumida. La pérdida de respuesta se cubrió mediante reentrega e incertidumbre. Son ensayos finitos, sin garantía universal de ejecución única.

