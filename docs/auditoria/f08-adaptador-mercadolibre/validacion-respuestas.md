# Interpretación de respuestas

Se usa el texto original de cada número del JSON mediante el contexto del reviver de Node. Los identificadores decimales se validan como cadenas desde la deserialización. Los importes conservan precisión decimal y moneda por separado. No se calculan totales en coma flotante.

Se verifica sitio cuando se informa y se requiere MLM al identificar al vendedor. Se contrastan vendedor de orden y publicación, remitente del envío, relación de cada línea asociada, conversación y participantes. Los pagos proceden de una orden comprobada y se contrastan orden y cobrador cuando están presentes. Una discrepancia invalida la lectura.

Una estructura esencial ausente falla. Una orden parcial conserva calidad incomplete, estados no reconocidos conservan el valor con calidad unknown y una proyección suficiente puede ser valid. El 404 queda separado. Incluso una orden válida lleva automationAllowed=false. Valores opcionales nulos no prueban ausencia de personalización. Se descartan campos extra ajenos al contrato, texto del comprador y direcciones. Revisar cambios de esquema antes de ampliar la proyección.
