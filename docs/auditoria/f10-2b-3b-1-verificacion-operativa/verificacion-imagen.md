# F10.2B.3B.1 · Imagen y trazabilidad

lumaescommercial:2a resuelve a sha256:e703a7966c10d1726bb23140c13e1f7e1fb391ae58b853e381d67ca6f3181871, idéntica a revision-reproducible.md. Se cotejaron 31/31 SHA-256 del árbol local usando las rutas y valores de esa tabla. También coincidieron los 17/17 archivos de infrastructure/commercial de la tabla dentro de /workspace/commercial en la imagen. Sin reconstrucción.

Identificadores efectivos de los contenedores

- API, web, receiver y proxy — sha256:dce3dbb915913fcc14fe0a515b22c9aa537150a5792cf499a328691de214b978
- PostgreSQL — sha256:e742a2668255221388004f3a42b6150a2103f5054ab3a4a93ae9e4f01e551c35
- Redis — sha256:7f7d30b7fdd09467bac58198a1f166dd69789d348d4fe859cccb20e0cf287fbe
- Connector — sha256:4955524aeaa379e154023d5a027c250f7b35041a2e7e950cf13f144bc9b9c5ba

La diferencia pre-3A está prevista en la guía. Solo API, web y el nuevo egress deben quedar en la imagen auditada en 3B.2. Ante otra huella detenerse y solicitar nueva verificación.
