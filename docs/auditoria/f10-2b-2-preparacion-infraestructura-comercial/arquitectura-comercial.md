# F10.2B.2 · Arquitectura propuesta

Proyecto Compose independiente lumaescommercial, reservado para separar nombres y ciclo de vida. Definición de diseño, aún sin manifiesto ejecutable de producción. Usar imágenes de web y API construidas de una revisión aprobada y fijadas por digest. Reutilizar la imagen API con procesos y permisos distintos solo tras separar el arranque comercial del de pruebas.

|Servicio|Redes privadas propuestas|Responsabilidad|
|---|---|---|
Conector exclusivo|salida de túnel y borde|Solo tráfico hacia proxy TLS 8443
Proxy|borde y frontal|Hosts exactos, rutas cerradas y límites
Web|frontal y panel|3000 interno, sesión OWNER nueva
API y coordinador OAuth|panel, datos y egreso restringido|3001 interno, canje e identidad bajo permiso puntual
Receptor|frontal e inbox|Inserción acotada sin acceso a tokens
PostgreSQL|datos e inbox|5432, permisos separados por rol y esquema
Redis|datos|6379, TTL de state y coordinación
Custodia y respaldo|datos con accesos separados|Cifrado, restauración aislada y auditoría
Supervisor|métricas internas|Estado de TLS, rechazos, latencia y capacidad sin cuerpos

Sin ports de host. Redes internas salvo salidas filtradas. Revisar solapamientos al asignar subredes. Volúmenes propios pgdata, redisdata y audit con prefijo del proyecto. Respaldo cifrado fuera del host. Worker, renovación periódica, agentes F13, consumidores de avisos y transmisor ausentes de la primera composición. No añadir WireMock ni fixtures.
