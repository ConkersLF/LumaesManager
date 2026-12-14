# Transferencia a Antigravity

El alcance de esta fase se limita a contratos. No se modificaron componentes ni se creó UI v11.

| Vista existente | Datos respaldados | Precaución |
|---|---|---|
| Productos | list de catálogo, publicaciones, variantes, SKU, historial, configuración, conflictos, additional y referencia de plantilla | Sin editor de textos ni activación comercial. No hay endpoint general de plantillas |
| Detalle de pedidos | history de catálogo, decisionCurrent y decisionHistory, cantidades, estado, versión, motivos, texto vigente, sendHistory | Conservar request e id de intención. Un borrador o una aceptación no acreditan entrega |
| Monitoreo | sendSummary, grupos, registros recientes, antigüedad, repeticiones, último error, decisionReview | Estado desconocido si no existe señal del consumidor o corte. No presentar un resumen histórico como disponibilidad |

Usar POST /api/admin/catalog con sesión y mismo origen. Ejemplos y códigos en [contratos administrativos](contratos-administrativos.md). Distinguir claramente simulación, incertidumbre, rechazo y confirmación ficticia. No solicitar al navegador identidad del vendedor, destinatario o evidencia del proveedor.

Una futura interfaz de plantilla podrá mostrar propósito, versión, actor, vigencia, variables permitidas y límite efectivo cuando exista contrato de lectura específico. Para edición, aprobación y recuperación se requieren permisos y operaciones nuevas. No prometer edición, botón de reenvío ni control de reactivación. La propuesta cabe en las vistas actuales.
