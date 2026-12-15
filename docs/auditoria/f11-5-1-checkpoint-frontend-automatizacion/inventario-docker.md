# F11.5.1 · inventario docker

Una composición lumaaudit125 con redes internas backend, private y simulator sin puertos publicados. Se conservaron testpg (85,43 MB) y testredis (1,389 MB). Imágenes lumaaudit125:test 1,75 GB, browser 2,82 GB, deps 1,62 GB y old 1,75 GB. No sumar tamaños por capas compartidas. El navegador usa aproximadamente 1,19 GB exclusivos y la aplicación 127 MB.

Tras stop con espera de 30 s, PostgreSQL, Redis, Worker y OAuth ficticio salieron con 0. API, Web y WireMock con 143. Ningún 137 ni OOM. SIGTERM no prueba vaciado interno completo. El contenedor auxiliar de Chromium cranky_mahavira terminó con 0. Se mantienen para retirada autorizada el clon, extracción del padre, scripts de auditoría, imágenes exclusivas, contenedores detenidos y volúmenes. No hubo limpieza global.

Se observó lumaui102 activo con su entrada local y siete servicios. lumareg102 tenía siete contenedores detenidos. Ninguna intervención en esos proyectos, lumaes-manager, Guacamole ni el túnel.
