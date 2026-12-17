# F10.2B.2 · Inventario Docker

|Recurso|Inicial|Final|
|---|---:|---:|
Contenedores totales|368|375
Activos|27|27
Detenidos|341|348
Volúmenes|128|131
Imágenes|116|119
Caché GB|94,43|96,77

Se observaron 108 redes al inicio. Se reservó lumaaudit140 para evitar destruir evidencia anterior. La única composición de validación terminó con web, API, worker, oauthfake, redis, postgres y wiremock detenidos. Se conservaron testpg, testredis y engraving. La sonda HTTPS efímera usó la imagen de prueba sin publicar puertos. Sin limpieza global ni eliminación de volúmenes. No se ordenaron cambios en lumaf12local, lumaui102, lumareg102, lumaes-manager, bloques de recuperación, Guacamole, guacd o cloudflared.
