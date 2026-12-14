# Motor de clasificación

apps/api/src/market/catalog-engine.ts exporta current, classifyCatalog y summarize. El servicio market/catalog.ts autoriza contexto, carga todas las configuraciones de la generación y captura un instante único para la operación. Para reproducir una clasificación se conservan la entrada observada, la hora, los identificadores de revisión y el historial inmutable.

| Motivo | Significado |
|---|---|
| variant / publication | Revisión específica o predeterminada |
| insufficient | Faltan datos o cantidad válida |
| unconfigured / no_rule | No existe publicación o regla aplicable |
| missing_variant / unknown_variant | Falta identidad o la variante no está registrada y autorizada |
| inactive | Serie desactivada |
| sku_mismatch / conflict | SKU incompatible o varias revisiones activas del mismo nivel |
| invalid_rule | Defensa ante clasificación inesperada |

Las cantidades positivas de hasta 30 dígitos se leen como texto y se agregan con BigInt. Si alguna cantidad falta, units vale null y missingQuantity informa cuántas líneas carecen de cantidad conocida. No se imputa una unidad. Los subtotales conocidos siguen separados. La clasificación depende de la misma entrada, conjunto de revisiones e instante, nunca del estado de pago.
