# F11.5.1 · regresion ui v11 v14

## v11

El catálogo se consulta mediante la operación catalogPage de POST /api/admin/catalog. Se probó cambio de página con respuesta demorada, búsqueda y filtros combinados por publicación, configuración y clasificación en servidor, así como preview. Vitest comprobó variantes, SKU repetido, herencia, inactivas, sin configurar y conflictos. En el panel se adelantó otra revisión real con request propio, mismo expected y motivo distinto. La operación adelantada obtuvo 200, la del formulario 409. La recarga de catálogo mantuvo la propuesta local. La vista de Laboratorio v04 continuó accesible.

## v12

En /productos?fuente=contrato&vista=plantillas se creó una plantilla mediante formulario. Desde Chromium se comprobaron por BFF dos páginas de tamaño uno, revisión, 409 al repetir la revisión anterior, activación con sustitución de la selección, historial de tres registros, previsualización, rechazo 400 de variable ajena y desactivación dejando current nulo. head es global y cada cambio agrega una versión. Crear o revisar no activa. {productos} es obligatorio una vez. El límite se aplica en puntos de código y es interno.

## v13

/pedidos/contrato/[external]?vista=personalizacion mostró el borrador vigente de una intención preparada y la venta sin evaluaciones. Se comprobó el estado incierto y el enlace de regreso con offset y filtro de pago conservados. La información general v08 se visitó por separado. Vitest verificó paginación, cantidades, clasificaciones, estados e historial, ocultamiento de borradores vencidos o invalidados y rechazo de redirección externa. No se extendió la vigencia de cinco minutos.

## v14

/integracion/mercadolibre?vista=automatizaciones presentó sendPage y decisionReview, historial bajo demanda, actualización manual y enlace funcional a v13. En la muestra visible hubo cuatro intenciones, una pendiente, una confirmada de prueba, un rechazo y una incertidumbre. Se combinaron estado y venta y se abrió el detalle de incertidumbre. Se mantuvieron conexión v06 y monitoreo v09. Las pruebas verificaron totales sobre el filtro, exclusión de ACCEPTED y UNCERTAIN de pendientes, oldestMs nulo e indicadores unknown. Sin controles de envío o reactivación.

## Tiempo y volumen

Se ejecutaron pruebas de fechas v10 y v14 para America/Mexico_City, desde inclusivo y hasta exclusivo. El 14 de diciembre de 2026 abarca desde 06:00:00.000Z hasta esa hora del día siguiente por conversión de zona. En v14 se observó rango vacío de 2010 y cero consultas con rango invertido. El caso F11.5 en PostgreSQL comprobó 110 confirmaciones y 50 filas en página dos, además de casos de paquete compartido. La combinación de más de 50 filas con órdenes múltiples en la interfaz se cubrió con decodificadores unitarios. No se alteró el perfil para simular ese volumen.
