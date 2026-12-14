# Inventario de reutilización

| Componente | Uso en F11.2 |
|---|---|
| Business, User y AdminSession | Identidad y autorización F04 por negocio |
| MarketConnection | Contrato testing, aplicación, vendedor, permisos, caducidad y generación |
| SalesOrder, SalesLine | Venta observada, revisión, paquete, cantidades y estado económico |
| SalesNotice y SalesEffect | Permanecen en F09. Un efecto de proyección no certifica contacto |
| CatalogProduct, CatalogRule | Identidad exacta, nombre, grabado, versión y datos adicionales |
| CatalogEvaluation | Fuente de líneas y revisiones por petición persistida |
| classifyCatalog | Único algoritmo de clasificación. Se vuelve a ejecutar en el instante de decisión |
| Market.conversation y schemas.conversation | Lectura controlada de metadatos F08 sin marcar como leído |
| LabListingRule, LabContactAttempt, LabGuide | Exclusivos del Laboratorio. No se importan estados o intentos |
| Plantillas o mensajes históricos | No acreditan permiso ni personalización comercial |

Se añadieron tres modelos separados para la plantilla, evidencia y registro de decisiones. Ningún intento del Laboratorio se transforma en un envío confirmado. La versión de decisión sirve también como versión del borrador local. Una clave estable de propósito y grupo permite contrastar distintas generaciones sin hacer visibles los registros de otro ámbito.
