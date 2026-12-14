# Persistencia y trazabilidad

```mermaid
erDiagram
  CatalogEvaluation ||--o{ DecisionRecord : fundamenta
  DecisionTemplate o|--o{ DecisionRecord : texto
  DecisionEvidence o|--o{ DecisionRecord : contacto
  MarketConnection ||--o{ DecisionRecord : autoriza
  User ||--o{ DecisionRecord : solicita
```

DecisionRecord mantiene la identidad del grupo y de conversación, ámbito, actor, fecha, expiración, versión, evaluación, evidencia, plantilla, resultado, motivo y borrador cuando corresponde. La instantánea guarda órdenes, revisiones, estados, importes exactos, resúmenes criptográficos de pagos y cancelaciones, líneas clasificadas, reglas y componentes cubiertos. Los resúmenes permiten detectar diferencias sin duplicar los datos originales de pago. No reconstruyen por sí solos un comprobante.

La versión dentro del grupo identifica la decisión y el borrador de esa revisión. Las relaciones históricas se reconstruyen por propietario, grupo y versión. Los cambios de datos marcan invalidated en lugar de borrar la fila. La consulta muestra el estado original y oculta el texto obsoleto. Una expiración produce STALE en la lectura aunque la invalidación todavía no se haya materializado. El rol de aplicación sólo recibe lectura e inserción en las tablas nuevas, con actualización limitada a invalidated en DecisionRecord. No hay registro de entrega ficticia ni contenido completo del comprador.
