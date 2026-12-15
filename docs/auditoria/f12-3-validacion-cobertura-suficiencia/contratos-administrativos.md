# F12.3 · contratos administrativos

POST /api/admin/catalog continúa limitado a 4096 bytes con solicitud JSON de mismo origen, cookie válida, autorización OWNER, permisos orders y messages, lectura, conexión SNAPSHOT y generación actual. El BFF conserva no-store. El ámbito procede del servidor.

Todas las operaciones requieren sale externo textual y op. Las consultas y assessmentSave aceptan page desde 1 y size entre 1 y 50, con 20 por defecto.

| op | Entrada adicional | Función |
| --- | --- | --- |
| pieceRequirements | rule, expected numérico, alternatives, exclusions opcional | Registrar una versión para una regla activa de esa venta |
| assessmentPreview | ninguna | Calcular resumen, fingerprint, requisitos y filas por línea |
| assessmentSave | expected igual a fingerprint | Registrar o recuperar evaluación equivalente |
| assessmentCurrent | ninguna | Recalcular y comparar con el historial |
| assessmentHistory | ninguna | Resúmenes descendentes con id, actor, created, current y state |
| assessmentUnits | line y filter opcional | Página de ordinales con motivos y procedencia |

filter admite all, complete, incomplete y files. No existe operación genérica de Prisma. HTTP 400 indica entrada inválida, 401 sesión ausente, 403 ámbito u origen denegado, 404 objetivo ausente y 409 versión incompatible.

