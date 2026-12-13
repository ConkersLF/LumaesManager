# Base de datos

F10 no añadió migraciones. Se aplicaron las diez existentes desde cero y seed de laboratorio. No corresponde transición 10 a 11. Los mecanismos nuevos usan la generación, reserva, versiones y cursores existentes. El control de activación es externo. Se mantuvo market_disabled y todos los límites de ámbitos de contrato.

Diseño futuro sujeto a aprobación. Separar roles, infraestructura y ámbito productivo. Crear registro de consentimiento y capacidades por negocio, aplicación, vendedor, ambiente, sitio y generación con auditoría y revocación. Autorizar nuevas altas únicamente tras verificación de identidad. Evaluar tablas comerciales separadas o particiones con restricciones de clase estrictas. Conservar prohibición de UPDATE de identidad y migración de filas de pruebas. Nada debe permitir promover datos de contrato.

Antes de cualquier migración de activación probar desde base vacía y clon saneado, verificar huellas, claves foráneas, unicidad y rechazo de combinación entre ambientes. Validar revocación, backup, restauración y retorno a acceso denegado sin pérdida de historial. No retirar market_disabled mediante configuración.
