# Arquitectura local

```mermaid
flowchart LR
  Owner[Administrador privado] --> BFF[POST /api/admin/catalog]
  BFF --> F04[Fastify y guardia F04]
  F04 --> Pin[Contrato y generación vigentes]
  Pin --> Tx[Transacción por ámbito]
  Tx --> Products[CatalogProduct]
  Tx --> Rules[CatalogRule]
  Sales[SalesOrder y SalesLine] --> Tx
  Products --> Engine[classifyCatalog]
  Rules --> Engine
  Engine --> History[CatalogEvaluation]
```

Las consultas y las mutaciones locales comparten una entrada cerrada. El handler deriva la conexión de la configuración privada de F10.2A, comprueba la señal SNAPSHOT y el archivo de vinculación. La operación vuelve a comprobar al actor y al vendedor en PostgreSQL. El núcleo puro recibe sólo productos, revisiones, identidad de línea e instante. No requiere Redis, OAuth, reloj externo ni llamadas HTTP para resolver una clasificación.

La proyección F09 se consulta bajo demanda. Se prefirió una tabla de evaluaciones sobre nuevas columnas mutables en SalesLine porque F09 puede actualizar la línea y las evidencias deben sobrevivir. El contrato persistido incorpora los identificadores y revisión observados. No hay barrido histórico ni tareas de cola. Los nueve nombres sólo existen en el generador sintético del backend.
