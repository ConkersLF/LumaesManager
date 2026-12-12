# F05 · Arquitectura y fuentes

La sesión administrativa F04 identifica al operador. El permiso OAuth identifica al vendedor ante una aplicación y nunca abre una sesión del panel. La web de Next.js limita la entrada a testing y delega al servidor. Fastify dentro de NestJS aplica el guard F04 antes de consultar PostgreSQL y Redis. El proveedor Node de pruebas vive en un servicio separado sin puertos públicos. No comparte rutas, catálogo ni estado con WireMock.

## Fuentes públicas consultadas el 12 de diciembre de 2026

- [Autenticación y autorización de Mercado Libre](https://developers.mercadolibre.com.mx/es_ar/gestiona-preguntas-respuestas/autenticacion-y-autorizacion). Según los extractos públicos indexados, el redirect debe coincidir con el registrado. El proveedor recomienda state y condiciona PKCE a su habilitación en la aplicación. Admite plain y S256. Aquí se exigen state y S256.
- [Intercambio y parámetros oficiales](https://developers.mercadolibre.com.mx/en_us/en_us/authentication-and-authorization). POST de formulario con credenciales en cuerpo, incluido el secreto del cliente confidencial junto al verificador. No se sustituye el secreto por PKCE. La respuesta del proveedor añade user_id y las duraciones se leen del grant.
- [Errores oficiales](https://developers.mercadolibre.com.mx/es_ar/envio/autenticacion-y-autorizacion). invalid_client requiere comprobar identidad y secreto. invalid_grant puede incluir código inválido, revocado o expirado, aplicación distinta o URI no coincidente. Ninguno justifica repetir automáticamente el mismo código.
- [RFC 7636, secciones 4 y apéndice B](https://www.rfc-editor.org/rfc/rfc7636). S256 usa una función hash, no cifrado reversible. La prueba reproduce el vector publicado.

La consulta de Mercado Libre se limitó a extractos indexados porque la apertura directa de la guía no estuvo disponible. No se verificaron aprobación, consola, dominio de autorización mexicano ni permisos efectivos. No se invocaron endpoints comerciales.
