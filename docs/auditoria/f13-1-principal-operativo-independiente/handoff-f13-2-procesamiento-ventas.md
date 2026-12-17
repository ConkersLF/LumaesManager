# F13.1 · handoff f13 2 procesamiento ventas

Propuesta sin implementar. El permiso SALES_COUNT no sirve para consumir obligaciones. Separar permisos de recepción técnica, despacho, consumo, lectura, sincronización, reconciliación y recuperación. Identificar principal y generación independientemente del administrador y resolver el ámbito en el mediador.

```text
notificación → validación y SalesNotice durable → despachador
→ referencia BullMQ → consumidor → reserva y lease PostgreSQL
→ proyección SalesOrder / SalesLine → recibo y reconciliación
```

1. Validar receptor y origen antes de crear la obligación. La cola transporta una referencia opaca. Recuperar la identidad real del trabajo en PostgreSQL.
2. Al despachar, reservar con versión, instancia y vencimiento. Conservar SKIP LOCKED y evitar un bloqueo global en cargas multivendedor. Revalidar tras toda espera.
3. Comprobar autoridad y alcance antes de leer y antes de confirmar el efecto. Unir la actualización y deduplicación con la proyección. Rechazar propietario de lease anterior, revisión antigua o generación distinta. No borrar pendientes al revocar.
4. Si caduca la reserva o falla Redis, recuperar desde la obligación durable. Exigir una concesión explícita tras revocación. Poner obligaciones de otra generación en revisión, sin trasladar permisos.
5. Probar consumidores competidores, entregas repetidas y desordenadas, caída antes y después del commit, reconciliación por cursor y pérdida del proveedor. Diseñar aislamiento de proceso y rotación antes de cualquier ejecución permanente.

