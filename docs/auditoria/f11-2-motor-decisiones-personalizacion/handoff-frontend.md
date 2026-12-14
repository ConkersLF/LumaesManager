# Transferencia para interfaces futuras

Conservar las pantallas actuales. No se implementaron cambios visuales.

- Productos puede utilizar list del catálogo para estado de configuración, regla, versión y conflictos. No deducir necesidad de contacto sólo del grabado.
- En el detalle de pedido conservar la referencia de evaluate para consultar history del catálogo, decisionCurrent y decisionHistory por request. Mostrar cantidades, motivo, versión, vigencia y texto únicamente si corresponde. Cuando state sea STALE mostrar el estado original como histórico y solicitar reevaluación explícita. DRAFT_READY debe etiquetarse como borrador local.
- Monitoreo puede consultar decisionReview para los últimos 50 casos de bloqueo y revisión vigentes. No es un recuento global ni un monitor de entrega. Presentar generación pendiente de conciliación como incidencia, sin mostrar datos de la generación anterior.

El [contrato HTTP](contratos-administrativos.md) devuelve referencias de evidencia y estado de contacto. No proporciona cuerpos completos, un buscador histórico global, detalle de entrega ni un botón de envío. Las solicitudes previas sólo pueden indicarse según la evidencia de la decisión. Al expirar la sesión o perder alcance retirar los datos. Ante fallo de red mantener estado desconocido. No crear pestañas ni controles sin soporte.
