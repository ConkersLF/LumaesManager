# Modelo de reglas

```mermaid
erDiagram
  CatalogProduct ||--o{ CatalogRule : versiones
  SalesOrder ||--o{ SalesLine : lineas
  SalesLine }o--o{ CatalogEvaluation : instantaneas
  CatalogRule }o--o{ CatalogEvaluation : evidencia
```

Las dos últimas asociaciones son referencias lógicas en JSON histórico, no claves foráneas mutables. CatalogRule identifica una revisión mediante UUID y su serie por ámbito, producto y slot. La edición ordinaria usa slot 1. Una segunda serie existe sólo para ejercitar un conflicto importado sintético. Puede desactivarse sin permitir crear duplicados arbitrarios.

kind sólo admite standard o engraving. En grabado design admite name, text, logo o design. additional indica si faltará información del comprador, instructions describe la configuración y template reserva una referencia local futura. En estándar no se admiten estos detalles de grabado. El contrato limita textos y no almacena datos de compradores ni instrucciones individuales. Para veinte unidades se conserva la cantidad 20 sin suponer que compartan diseño.

active habilita la revisión. effective se fija al escribirla. La vigencia anterior termina lógicamente cuando se aplica una versión superior. No hay programación futura mediante la API. Una regla base se configura explícitamente sobre la fila de publicación y es predeterminada. unknownVariants sólo se admite en la base y se desactiva por defecto.
