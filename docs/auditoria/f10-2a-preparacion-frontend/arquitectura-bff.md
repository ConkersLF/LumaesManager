# Arquitectura F10.2A

Windows → entrada TLS local → Next.js /api/admin → API Fastify privada /admin → PostgreSQL. Redis participa en F04. Los procesos internos se comunican en la red de testing. El navegador no conoce la URL de la base ni el Gateway de F10.

Se optó por integrar las lecturas dentro de la API administrativa. Enviar la cookie F04 a otro Gateway exigiría traducir sesiones y levantar un operador de monitoreo solo para diseñar vistas. Se extrajeron scopeOf y salesSummary de Sales sin cambiar su cálculo. El Gateway original conserva su autenticación, transporte, interlock y diagnóstico en vivo. Aquí se ofrece una instantánea de la misma proyección con un contrato explícito y sin operador de red comercial.

1. La entrada de Windows valida host, origen y contexto de navegación, fija el destino web:3000 y transmite solo cabeceras necesarias. Solo traduce la cookie segura de testing al nombre interno F04. No admite destinos definidos por el cliente.
2. Next valida el perfil, método, origen, ruta y parámetros. No acepta selectores de identidad. Construye un GET desde apiOrigin fijo y la ruta aceptada. Solo envía la cookie F04. Sin redirects ni caché. Timeout de seis segundos.
3. El hook F04 existente comprueba Redis, vigencia, revocación, usuario activo, rol OWNER y negocio. Fastify registra únicamente cuatro GET en simulación privada de testing. El manejador valida de nuevo parámetros y entorno.
4. El binding de contrato fija negocio, proveedor, país, aplicación y vendedor. Se valida el par conexión/generación publicado por el generador fuera de la base. Se requieren CONNECTED, vigencia, permisos de órdenes y envíos, alcance read y ausencia de corte para leer ventas. Se recalcula el ámbito F09. Se releen archivo y corte antes de responder.
5. PostgreSQL usa RepeatableRead por respuesta. Los filtros preceden a count, skip y take. Prisma carga las líneas activas de la página por relación en lote. El envío se consulta solo al pedir detalle y dentro del mismo ámbito. El agregado consulta todas las filas filtradas. Las solicitudes sucesivas pueden observar cambios.
6. API y BFF decodifican el resultado con el mismo esquema exacto. No se devuelven objetos Prisma completos, claves de relación internas ni errores crudos. La consulta puede actualizar la vigencia de la sesión por F04. No escribe sobre ventas.

Decisión limitada a contratos privados. Para un operador futuro se necesita una fuente supervisada de salud y alertas con identidad de proceso, frescura y permisos revisados.
