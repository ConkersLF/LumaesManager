# Contrato para el futuro motor de decisiones

Consumir únicamente la evaluación autorizada por generación y request. Usar history para reproducir una existente. No confundir preview con una decisión persistida. Ejemplo parcial de datos sintéticos resultantes de evaluate.

```json
{
  "automationAllowed": false,
  "commercial": false,
  "orderCount": 1,
  "orders": [{"external":"1","pack":"900719925474099312345","status":"paid","revision":"ejemplo"}],
  "lines": [{"order":"1","item":"MLM101","variation":"1","quantity":"20","classification":"engraving","rule":"00000000-0000-4000-8000-000000000003","version":1,"reason":"variant","review":false}],
  "summary": {"lineCount":1,"units":"20","missingQuantity":0,"engraving":"20","standard":"0","unknown":"0","ambiguous":"0"},
  "review":false,
  "incomplete":false
}
```

Cada línea contiene además id, sku, candidatos, hora e indicador de automatización. Consultar la revisión de regla por id para design, additional e instrucciones. No inferir un único grabado por línea. Considerar insuficiente una orden incompleta, cantidad faltante, clasificación unknown o ambiguous o revisión que ya no coincida con la venta.

En una fase posterior autorizada se deberá cotejar negocio, generación, orden y paquete con las proyecciones actualizadas, pago y cancelación. Verificar por separado identidad de conversación y cobertura de mensajes previos, solicitudes y resultados inciertos. Una orden pagada con grabado no autoriza contactar al comprador. La evaluación no contiene conversaciones, decisiones de envío, borradores ni respuestas y no habilita automatización.
