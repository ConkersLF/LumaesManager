# F12.5 · inventario docker

Se verificaron los siete servicios detenidos de lumaaudit129, sin OOM. Web, API y WireMock tenían 143 y los demás 0. Se conservó esa composición sin reutilizar su base. El clon creó únicamente lumaaudit130 con las redes internas private, backend y simulator. Ningún puerto de host publicado.

Imágenes locales lumaaudit130:test de 1,75 GB, lumaaudit130-deps:test de 1,62 GB y lumaaudit130-browser:test de 704 MB. Son tamaños informados por Docker y comparten capas. No representan espacio incremental exclusivo. PostgreSQL 18 bookworm, redis 7.4 alpine y WireMock 3.13.2. Volúmenes lumaaudit130_testpg y lumaaudit130_testredis. Durante la verificación se midieron 97160 KiB en /var/lib/postgresql y 604 KiB en /data de Redis. El tamaño de lumaes_test observado fue 19764927 bytes.

Tras stop quedaron detenidos PostgreSQL, Redis, Worker y oauthfake con salida 0 y Web, API y WireMock con 143. OOMKilled falso en todos. El código 143 es compatible con SIGTERM y no certifica vaciado exhaustivo de tareas. Sin limpieza global ni eliminación de volúmenes. No se modificaron DNS, lumaes-manager, lumaui102, lumareg102, Guacamole ni rem.lumaes.store.

