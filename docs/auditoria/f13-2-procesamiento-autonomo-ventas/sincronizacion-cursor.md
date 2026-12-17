# F13.2 · sincronizacion cursor

El agente solicita SALES_SYNC cada cinco minutos y continúa por páginas en los turnos siguientes. Reutiliza el cursor incremental de Sales.page, con solapamiento de cinco minutos, diez resultados por página y solapamiento de un registro entre páginas. El cursor guarda ventana, desplazamiento, total, firmas de páginas, versión, completitud, hueco y error.

Antes de avanzar se valida paginación, cantidad esperada, calidad, firma de página y consistencia del total. Las obligaciones y el avance se confirman en una transacción con control optimista de versión. Una página parcial se rechaza. Un resultado de tamaño cero solo es válido con metadatos compatibles. Una ventana incompleta se reanuda por el cursor o se vuelve a solicitar desde el inicio si el error invalida la página.

La prueba interrumpió el sincronizador después de la primera página y lo ejecutó en otro proceso para concluir las 12 ventas del conjunto. La ejecución continua también recorrió varias ventanas. Son frecuencias de laboratorio.

