# F12.2 · acceso administrativo contenido

POST /api/admin/catalog con op replyContent, sale y notice. La ruta Fastify /admin/catalog exige modo privado, snapshot, cookie y conexión autorizada. El dominio exige sesión OWNER activa del negocio, permisos orders y messages con read, ámbito calculado en servidor y generación conectada. No hay concesiones para usuarios secundarios.

Se exige CORRELATED sin conflicto, coincidencia de tenant, paquete y miembros, sin compra cancelada. Solo se entrega el texto autenticado de un aviso bajo solicitud. replyPage conserva la salida sin texto. Las respuestas son no-store. Los accesos resueltos se registran en PieceAudit. Los rechazos de validación o autorización interrumpen la transacción. No hay llamada de marcado.

