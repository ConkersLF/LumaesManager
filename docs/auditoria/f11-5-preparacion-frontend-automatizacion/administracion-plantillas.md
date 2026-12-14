# F11.5 · administracion plantillas

Se eligió un módulo interno de operaciones explícitas en admin-tools.ts bajo el contrato existente para compartir autorización, transacción y bloqueo. DecisionTemplate conserva la secuencia global por ámbito. series agrupa revisiones de la misma plantilla y, para filas antiguas sin serie, se toma el propio identificador. El nombre no es clave de identidad.

Cada acción añade una fila. La versión activa efectiva corresponde al último evento de activación o desactivación, incluyendo las filas heredadas. Revisar la activa registra desactivación con el contenido nuevo. No hay dos activas efectivas aunque el historial conserve varias activaciones. Las fechas de modificación corresponden a la creación de cada versión. La autorización se limita al propietario de testing. No hay aprobación comercial ni delegación de permisos.
