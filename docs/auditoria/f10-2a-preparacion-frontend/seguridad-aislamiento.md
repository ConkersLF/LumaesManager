# Seguridad y aislamiento

La revisión partió de main en c95fa3e0941f83831c81b635acf64246de0ddcac y del objeto anotado checkpoint-f10-monitoreo-comercial. git fsck sin hallazgos. Los informes F08.1 y F10.1 sin seguimiento se conservaron.

Antes de crear recursos se revisaron inventario F10.1, subredes, rutas y puertos. Docker ocupaba los rangos 10.247.106–108 y 111–114 de tamaño /24. En C había 309229174784 bytes libres y en D 960224010240. El puerto habitual 3000 ya estaba publicado en loopback.

- lumaui102_private usa 10.247.115.0/24 y lumareg102_private 10.247.116.0/24. Son redes internas con testpg y testredis distintos. La comprobación de Compose bloquea publicación de puertos de aplicación y volúmenes de otro proyecto.
- Solo la entrada temporal lumaui102-edge une la red del frontend con lumaui102_edge 10.247.117.0/24. Publica 127.0.0.1:3447. Destino fijo web:3000. Sin URL arbitraria, acceso al Gateway ni publicación de API, Redis, WireMock o PostgreSQL. La red de entrada no sustituye un cortafuegos de producción.
- TLS local con clave efímera en memoria del contenedor. Edge usa perfil de Windows separado y excepción de confianza limitada a la huella SPKI efímera. Sin cambio de almacén global, hosts ni DNS. Cookie __Host-ui102 host-only Secure, HttpOnly, SameSite Strict. En el tramo interno aislado se conserva la sesión local F04. El proxy verifica origin antes de traducirlo. No envía cabeceras de identidad.
- F03 exige testing, simulación y ML_MODE disabled. El generador verifica el destino lumaes_test y el host postgres-testing mediante configuración validada. La restricción market_disabled y las diez migraciones siguen intactas.
- Los archivos de .local son privados y quedan fuera de Git, Docker build y entrega. El estado del perfil se monta de solo lectura en API. Solo generación y la sonda negativa de regresión tienen escritura específica. Proteger la cuenta de Windows, los perfiles de navegador y esos archivos. No compartirlos ni pegar su contenido en informes.

El corte local de instantáneas es independiente del interruptor de F10. No representa revocación distribuida ni controla una conexión comercial. No hay procesos comerciales activos.
