# F09 → F11.1 → F11.2

1. F09 persiste SalesOrder y SalesLine. La fase no cambia el consumidor, los cursores o la recepción.
2. El administrador privado llama a evaluate con las órdenes autorizadas y un UUID de solicitud. El catálogo asigna el ámbito en servidor, conserva revisión, línea, SKU, variante y cantidad. Una preview del catálogo no sirve como referencia.
3. Para evaluar la elegibilidad usar decide con el mismo UUID. Se recupera la evaluación persistida, no un JSON propuesto por el navegador. Se comprueban otra vez la conexión, órdenes, autorización y reglas. Se exige evidencia de contacto independiente.
4. Si cambian entradas, consultar decisionCurrent. Los resultados caducados se presentan como STALE. Crear otra evaluación de catálogo cuando la revisión ya no coincida y repetir expresamente la comprobación. Una solicitud anterior no desaparece con este cambio.
5. No existe consumidor automático, generación masiva histórica, intento de escritura al proveedor ni trabajo de envío. El entorno habitual no se inicializó. Sin fixtures de conversación el resultado permanece pendiente o restringido.
