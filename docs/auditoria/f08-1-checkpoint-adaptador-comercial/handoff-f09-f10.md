# Guía para las siguientes etapas

## F09 · Diseño pendiente

1. Mantener FixtureInbox, FixtureEffect y /lab/events exclusivos de simulación. Crear receptor, tablas y rol separados para el canal comercial. Verificar autenticidad, tamaño, tópico y vínculo de aplicación, sitio, ambiente y vendedor antes de aceptar. Una notificación solo avisa de un cambio.
2. Persistir evento, obligación y salida transaccional en el mismo commit antes del acuse. Clave única por negocio, conexión, generación, tópico e ID externo. Aislar faltantes y colisiones. Encolar solo el ID interno. Reclamar con vencimiento e intento y recuperar reservas y trabajos perdidos desde SQL.
3. Resolver permisos y vendedor del lado servidor. Descartar generaciones caducas. Consultar el recurso mediante la fachada tipada sin seguir URLs externas. Registrar versión y hora de observación. Ante eventos tardíos o simultáneos, releer y evitar regresiones. Confirmar efecto y obligación juntos con clave única por finalidad y recurso.
4. Proyectar órdenes, pagos, moneda y calidad, separando líneas, cantidades, variantes y referencias opcionales de paquete y envío. No asumir relaciones uno a uno. Excluir datos privados y automatización. Probar cruces de vendedor, entregas repetidas, cambio de generación y reinicios.
5. Persistir cursores por cuenta, tópico y sitio. Avanzar tras persistir la página, solapar lecturas, deduplicar y registrar huecos. Complementar missed_feeds, con ventana de hasta dos días, mediante conciliación paginada de órdenes. Mantener R2 abierto hasta verificar recuperación comercial.

## F10 · Bloqueos técnicos obligatorios

- Transporte HTTPS restringido por origen y operación, TLS verificado, sin redirecciones, salida filtrada, límites durante streaming y descompresión, presupuestos temporales y cuotas. Probar con destinos privados controlados.
- Política cerrada por capacidad, ambiente, negocio y vendedor. Separar alta, identidad y monitoreo. Ensayar apagado de emergencia. Mantener escrituras y mensajes individuales sin garantías bloqueados.
- Nuevas altas autorizadas mediante migración revisada, sin promover fixtures. Integrar renew con exclusión por versión e intento, recuperación conservadora, alertas y rotación de claves externas con restauración probada.
- Probar callback HTTPS en navegador entre manager y api con sesión Strict exclusiva del host, correlación de navegador, PKCE, consumo único y POST final autenticado con CSRF. Excluir demo. Probar sesiones ajenas, repetición y saneamiento.
- Verificar monitoreo sin cambios de estado, incluido mark_as_read=false. Repetir regresiones antes de cualquier enlace.

## Autorizaciones externas también obligatorias

El propietario debe aprobar aplicación, vendedor, operaciones, despliegue, dominio, ventana, primera autorización y plan de baja. El proveedor debe admitir redirect exacto, permisos funcionales, tópicos y recursos MLM. Validar cuotas y efectos con una cuenta de ensayo autorizada antes de ampliar capacidades. Este checkpoint no concede esas autorizaciones.
