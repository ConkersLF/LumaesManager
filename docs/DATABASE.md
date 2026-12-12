# Modelo conceptual y lógico inicial

## Altas del laboratorio

LabListingRule conserva la regla JSON por identificador único de publicación. LabGuide conserva los bytes PNG con un identificador derivado de SHA-256, de modo que repetir la carga de la misma imagen reutiliza su referencia. El usuario de aplicación dispone de SELECT e INSERT sobre ambas tablas. Las reglas iniciales siguen en archivos de simulación.


## Pedidos de corridas del laboratorio

LabOrderProjection conserva el detalle JSONB del pedido sintético principal por identificador único de corrida. La API de laboratorio puede consultar e insertar. Reiniciar WireMock conserva estos pedidos.


**Implementado en F2.** El esquema de Prisma y la migración `202611280001_foundation` son la referencia para la base ejecutable. Las trece tablas de dominio, permisos efectivos, semilla y verificación de restauración se detallan en el [informe](FASE_2.md). El catálogo usa un SKU por producto para la semilla. Variantes, outbox, intenciones de envío, adjuntos e inventario quedan para sus flujos posteriores.

## Diseño de referencia de F1
Una cuenta del canal recibe muchos pedidos. Cada partida identifica qué se vendió y puede requerir varias especificaciones si se graban nombres distintos. El paquete de mensajería puede agrupar pedidos. Una confirmación acepta una revisión concreta. Los hechos comerciales del canal, decisiones de contacto y etapas del taller tienen ciclos independientes. [Relaciones](diagrams/ARQUITECTURA.md).

## Convenciones lógicas
PK UUID internas salvo puentes con PK compuesta. FK obligatorias salvo indicación; FK hacia otra cuenta prohibida mediante referencias compuestas (cuenta_id, id). Identificadores de terceros de tipo texto, únicos dentro de cuenta y tipo de recurso. Fechas timestamptz en UTC; America/Mexico_City al presentar o calcular cortes. Importes numeric(14,2) con moneda explícita, inicialmente MXN. Cantidades enteras positivas para piezas. Mantener received_at y fecha del hecho por separado. Estado externo textual con fecha y procedencia; valor desconocido detiene decisiones dependientes.

| Entidad o grupo (MVP salvo marca) | Campos, reglas y cardinalidad |
|---|---|
| negocio, usuario, rol, permiso | Un negocio con zona y preferencias. Usuario(login normalizado único, hash, activo); usuario_rol y rol_permiso N:M con PK de ambas FK. Sesión con digest único, expiración y revocación |
| cuenta_integracion, credencial | Cuenta(canal, vendedor_externo) única; 0..1 secreto vigente por cuenta con ciphertext, nonce, versión de llave, caducidad y contador de rotación |
| producto, sku, publicacion, variante | Producto 1:N SKU con código único. Publicación única por cuenta y referencia. Variante única por publicación y clave normalizada (incluye base), FK a SKU opcional mientras se clasifica; política y plantilla versionada |
| comprador, pedido, partida | Comprador con clave externa acotada a la cuenta. Pedido único por cuenta/referencia, FK comprador, importe, estado, fechas. Partida única por pedido/clave estable interna de línea; guarda cantidad, referencia vendida y política aplicada |
| envio, pedido_envio | Entrega con plazo y fuente; puente para envíos compartidos o parciales, PK doble. Permite plazo desconocido sin inventar fecha |
| conversacion, conversacion_pedido, mensaje | Hilo por cuenta y referencia disponible; puente a pedidos. Mensaje único por cuenta/ref externa cuando exista; dirección, instante, texto protegido y estado de entrega opcional |
| plantilla_version, regla_version, ejecucion | Identidad lógica + número de versión únicos; ejecución FK versión, evento y resultado; política puede requerir plantilla fija del proveedor |
| evento_entrante, outbox, tarea | Evento con clave confiable cuando exista e índice único parcial. Outbox con clave de trabajo, lease, vencimiento y estado; tarea con objetivo y fecha única por finalidad; facilita reconstrucción |
| intencion_envio | Clave de negocio única por cuenta, hilo/ámbito comercial y propósito/episodio; FK ejecución, versión, digest, estado y evidencia remota opcional. Constituye registro de idempotencia del efecto |
| solicitud, revision, adjunto, diseño | Partida 1:N solicitudes por grupo de piezas; suma cubierta ≤ cantidad vendida bajo bloqueo. Solicitud 1:N revisiones numeradas únicas, texto/fuente/observaciones; diseño apunta a revisión y adjunto privado. Confirmación enlaza revisión y evidencia |
| orden_produccion (básica en MVP; detalle F7) | FK a solicitud y revisión aprobada, combinación única para liberar trabajo. Para producto estándar, ruta directa por partida. Prioridad por despacho, etapa, hora y operador |
| inventario, reserva, movimiento (F7) | Saldo por SKU/ubicación único. Reserva por partida/SKU/ubicación, estado y unidades. Movimiento firmado inmutable con clave única de operación y referencia a reserva. Ajustes con autor y motivo |
| notificacion, auditoria | Excepción interna en MVP, canales ampliados F8. Clave de alerta activa por causa y destinatario. Auditoría de solo anexado con actor, acción, objeto, fecha, correlación y cambio permitido |

Índices operativos: pedido(cuenta_id, fecha_venta) para consultas históricas y ventas diarias. Pedido(estado_operativo, despacho_limite), mensaje(conversacion_id, fecha, id), outbox(estado, disponible_desde), tarea(estado, ejecutar_en), movimiento(sku_id, fecha). Índices parciales sobre intenciones ambiguas y trabajos pendientes. Medir EXPLAIN con datos de prueba antes de añadir índices secundarios.

Bloquear saldo y reserva en la misma transacción, verificar disponible = físico − reservado; liberar o consumir con clave única. El libro de movimientos permite recalcular físico y el conjunto de reservas activas permite recalcular reservado. Demanda diaria a 30/60 días = unidades válidas vendidas / días de la ventana; señalar historia incompleta y excluir cancelaciones. Cobertura = disponible / demanda; sin demanda, sin estimación. Fecha para pedir = agotamiento estimado − plazo configurable − margen de seguridad; alertar si ya venció.

Restringir eliminación de pedidos, movimientos y versiones referenciadas; cascada solo en puentes dependientes al purgar legítimamente. Desactivar catálogos y usuarios. Clasificar estados/indicadores como internos, contenido de mensajes y diseños como personal, tokens como secreto. Anonimizar comprador al cumplir retención acordada y preservar totales agregados. Roles separados de aplicación, migración y respaldo; probar restauración de tablas y archivos coordinados. Sin DDL ejecutado.

