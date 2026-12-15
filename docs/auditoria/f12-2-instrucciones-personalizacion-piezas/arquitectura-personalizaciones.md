# F12.2 · arquitectura personalizaciones

La especificación lógica se identifica por línea. PieceRevision es una instantánea inmutable. La primera versión aporta la creación y la última aporta fecha de actualización y responsable. La clave única de línea y versión evita dos cabezas de igual número. La anterior se referencia por clave foránea compuesta. Se evita una fila mutable de cabecera.

PieceSource expresa una relación de muchos avisos por revisión. PieceAudit separa consultas y cambios de la evidencia de contacto. Los tres nombres describen piezas independientemente del producto. La operación se ejecuta en la transacción de catálogo bajo el bloqueo del ámbito.

