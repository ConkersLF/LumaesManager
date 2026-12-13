# Calidad de venta

Se usan exclusivamente órdenes y envíos validados por Market. Se preservan los identificadores como texto desde la lectura JSON. Importes totales y precios numéricos usan numeric(60,20). El detalle de pagos conserva importes como cadenas decimales junto a ID, moneda, estado y aprobación cuando existen. No se calcula dinero con números binarios.

Se conserva el estado original y el detalle disponible de cancelación. Pending, approved, rejected y refunded se distinguen por pago. Un estado desconocido conserva su valor y la calidad de F08. Una venta marcada paid sin aprobación compatible exige revisión. Información parcial, precio ausente, regla desconocida, referencias inciertas o líneas ambiguas también requieren atención. La calidad no habilita acciones y SQL impone automationAllowed=false.
