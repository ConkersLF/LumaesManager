# F11.5.1 · validacion efectos secundarios

Conteos SQL de la base privada completa. La línea inicial incluye datos del ensayo de migración, Vitest y el seed normal explícito. Las decisiones invalidadas son un subconjunto de las decisiones.

| Corte | Evaluaciones | Decisiones | Invalidadas | Intenciones | Claves | Auditoría | SENDING | Reglas | Plantillas |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| Tras seed |433|422|407|261|785|1554|247|109|23|
| Lecturas |433|422|407|261|785|1554|247|109|23|
| Regla concurrente |433|422|414|261|785|1554|247|110|23|
| Plantillas |433|422|417|261|785|1554|247|110|27|
| Matriz visual |433|422|417|261|785|1554|247|110|27|
| Corte y recuperación |433|422|417|261|785|1554|247|110|27|

Una revisión y cuatro versiones nuevas invalidaron siete y tres decisiones respectivamente. No aumentaron SENDING, las intenciones ni sus eventos. El proveedor privado solo escucha en loopback durante la prueba o el seed y se cierra al finalizar. Durante navegación no existía receptor activo ni consumidor permanente. Cero solicitudes recibidas atribuibles a navegación. Esta conclusión se basa en el ciclo de vida, las operaciones HTTP y las huellas SQL, sin captura de paquetes. Vitest sí compara directamente las llamadas del proveedor antes y después de edición y previsualización.
