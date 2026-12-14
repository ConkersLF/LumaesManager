# F11.4 · inventario docker

Se verificó lumaaudit122 detenido antes de iniciar, con el mismo reparto de códigos de salida que lumaaudit123 y OOMKilled=false. Único proyecto nuevo lumaaudit123. Redes internas backend, private y simulator con prefijo del proyecto. Ningún puerto publicado. Volúmenes testpg 83,54 MB y testredis 1,345 MB.

| Contenedor lumaaudit123 | Imagen | Salida | Capa escribible en bytes |
|---|---|---:|---:|
| web-1 | lumaaudit123:test |143|16384|
| api-1 | misma |143|212992|
| worker-1 | misma |0|28672|
| oauthfake-1 | misma |0|4096|
| wiremock-1 | wiremock 3.13.2 |143|16384|
| redis-1 | Redis 7.4 alpine |0|8192|
| postgres-1 | PostgreSQL 18 bookworm |0|32768|

Los siete quedaron exited tras stop con 30 s. Ningún 137 ni OOM. El 143 es compatible con SIGTERM y no acredita vaciado exhaustivo. Imágenes browser 2,81 GB, aplicación 1,75 GB y deps 1,62 GB con capas compartidas. Espacio exclusivo informado de 1,184 GB, 121 MB y 2,517 kB respectivamente.

Candidatos a retirada previa autorización específica tras conservar evidencias: composición 123 detenida, redes, dos volúmenes, imágenes exclusivas, clon y sondas en work/check11. No retirar capas compartidas ni recursos del propietario. Sin limpieza global ni retirada de volúmenes. No se intervino lumaui102, lumareg102, lumaes-manager, Guacamole ni el túnel.
