# Alcance y aceptación
MVP funcional en simulación al cierre de F6. Valor en ventas reales condicionado a F9 y operación productiva autorizada en F11. Prioridad P0 para el circuito principal, P1 para operación ampliada y P2 para evolución. Las siguientes pruebas son criterios futuros.

| ID | Prioridad y función | Evidencia de aceptación |
|---|---|---|
| RF-001 | P0 recibir y conciliar ventas | Un aviso duplicado y una venta descubierta por conciliación convergen en un pedido por cuenta |
| RF-002 | P0 clasificar publicación, variante y partida | En una compra mixta solo las líneas configuradas generan solicitud; SKU ambiguo pasa a revisión |
| RF-003 | P0 mostrar venta, pago, cancelación y vencimientos | Un aviso atrasado no reactiva un pedido cancelado; se distingue plazo desconocido |
| RF-004 | P0 decidir contacto y seleccionar plantilla | Sin permiso, motivo, cupo, ventana, pago o autorización suficiente se registra abstención |
| RF-005 | P0 reglas versionadas, simulación e interruptor | El operador ve la regla y el motivo; la pausa bloquea despachos aún pendientes |
| RF-006 | P0 recuperar resultados ambiguos | Tras desconexión posterior al envío solo se reintenta con evidencia de ausencia y elegibilidad vigente |
| RF-007 | P0 conversaciones y grabado | Una respuesta se vincula al pedido y a la partida adecuada; cambios y confirmación conservan versión |
| RF-008 | P0 tablero y seguimiento | Se identifican pendientes, próximos al despacho, listos y excepciones con acceso al detalle |
| RF-009 | P0 laboratorio | Reproducir casos por semilla y reloj; la configuración de producción excluye sus rutas |
| RF-010 | P1 producción | Un diseño sustituido exige nueva aprobación; el operador sigue diseño, grabado, calidad y empaque |
| RF-011 | P1 inventario | Reserva concurrente evita exceso; cancelar libera una vez; saldos se reconcilian con movimientos |
| RF-012 | P1 reposición | Mostrar velocidad a 30/60 días, cobertura y fecha sugerida según plazo configurable de 50–60 días |
| RF-013 | P1 alertas y PWA | Alerta vinculada a pedido o SKU, deduplicada; push con consentimiento y contenido mínimo |
| RF-014 | P0 configuración y acceso | Solo propietario autorizado cambia reglas, plantillas, zona, roles y credenciales; queda auditoría |
| RF-015 | P2 móvil | Cliente nativo consume la misma API versionada y respeta permisos |

| ID | Condición transversal | Comprobación prevista |
|---|---|---|
| RNF-001 | Aislamiento | Desarrollo y testing carecen de salida al proveedor; sin servicios ajenos afectados |
| RNF-002 | Persistencia | Interrumpir worker y Redis; reanudar desde PostgreSQL sin repetir efecto confirmado |
| RNF-003 | Privacidad | Logs y respuestas sin secretos; acceso a adjuntos por pedido y permiso |
| RNF-004 | Experiencia móvil y WCAG 2.2 AA | Recorrido completo por teclado y pantalla estrecha con contraste y foco comprobados |
| RNF-005 | Rendimiento | Medir p95 de recepción persistida, consulta paginada y antigüedad de cola bajo ráfaga; proponer umbrales en F2/F3 |
| RNF-006 | Portabilidad y continuidad | Validar restauración en Linux aislado; producción independiente de la PC |
| RNF-007 | Trazabilidad | Desde una excepción se llega a evento, ejecución, intención y auditoría |
| RNF-008 | Calidad | Contratos compatibles, TS estricto y pruebas de regresión del recorrido crítico |

Pendiente del propietario: política de confirmación por producto, horarios de corte, tiempo de seguimiento, responsables, retención, objetivos de recuperación y carga de referencia. Pendiente del proveedor: condiciones efectivas de inicio de conversación en MLM. Límites de ejecución y herramientas en [desarrollo](DEVELOPMENT.md).
