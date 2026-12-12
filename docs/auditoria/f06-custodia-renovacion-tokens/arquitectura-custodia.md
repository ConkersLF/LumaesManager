# Arquitectura y amenazas

La API F04 comprueba sesión y OWNER. El intercambio F05 valida un grant sintético. Si el overlay de custodia está activo, el receptor transaccional sustituye al descarte. La API y el proceso renew comparten PostgreSQL como fuente de verdad. El worker comercial no recibe la clave. La web solo recibe un resumen. Redis participa en F04 y en el state de F05, no en la propiedad de la renovación.

| Amenaza | Defensa | Riesgo residual |
|---|---|---|
| Lectura de la base | Par cifrado con GCM y claves externas | Metadatos visibles. Comprometer también el host permite acceso |
| Sustitución de sobres | AAD, propósito, versión y restricciones SQL | Una restauración completa de una versión anterior exige conciliación |
| Dos renovadores | Reserva transaccional y comparación de intento y versión | No hay atomicidad con el proveedor |
| Respuesta perdida | Suspensión y reautorización | Puede descartarse un permiso válido |
| Activación comercial accidental | Destino literal, testing, checks SQL, validador sintético y F03 | No confiar en el administrador de un host comprometido |
| Robo de estado o CSRF | F04, origen del BFF, cookie Strict y asociación a sesión y generación | HTTPS y subdominios siguen pendientes |

## Fuentes oficiales

Consultadas el 12 de diciembre de 2026 mediante extractos públicos indexados, sin autenticar ni consultar recursos comerciales.

- [Autenticación y autorización](https://developers.mercadolibre.com.mx/es_ar/administra-proyectos-aplicaciones/autenticacion-y-autorizacion). El refresh está asociado al cliente, se usa una vez y se sustituye. La guía cita seis horas de acceso y seis meses para refresh. No fijamos el vencimiento del access token en seis horas.
- [Gestión de identidades y accesos](https://developers.mercadolibre.com.mx/es_ar/administra-proyectos-aplicaciones/gestion-de-identidades-y-accesos-oauth-y-tokens). La recomendación de automatizar antes del vencimiento matiza la descripción de renovar al expirar. El margen de dos minutos es una decisión local.
- [Errores OAuth](https://developers.mercadolibre.com.mx/en_us/introduction-services/authentication-and-authorization). invalid_grant admite varias causas. Exigir nueva autorización no equivale a confirmar revocación.
- [Usuarios y aplicaciones](https://developers.mercadolibre.com.mx/es_mx/usuarios-y-aplicaciones). La consulta de permisos y la revocación remota son operaciones distintas de borrar credenciales locales. Ninguna fue ejecutada. El alcance read y los identificadores ensayados pertenecen exclusivamente a la simulación.
