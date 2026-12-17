# F13.2 · concurrencia integridad

Se conservó el bloqueo global de F13.1 para las operaciones administrativas del principal único. El flujo de ventas usa bloqueos compartidos del principal y la concesión, la conexión y luego la obligación o recurso. No toma el cerrojo global en cada solicitud. Una actualización administrativa puede esperar a un lector que ya adquirió la autoridad. La reserva y recuperación usan SKIP LOCKED y el motor serializa revisiones de la misma venta mediante el bloqueo por ámbito, tema y recurso. No se alteró el nivel de aislamiento.

La prueba de carga procesó 100 ventas con dos entregas por venta y dos turnos de consumo concurrentes por ciclo. En cada uno de los 100 ciclos se exigió una sola confirmación válida. Se verificaron 100 obligaciones DONE, 100 referencias distintas y 100 repeticiones. Otras 100 solicitudes se hicieron después de revocar. No se cuentan como 100 revocaciones simultáneas.

La regresión adicional de F13.1 ejecutó por separado 102 ciclos con reservas, revocación, cambio de generación, versiones, consumidores y confirmación. Registró 34 confirmaciones para 34 trabajos dentro del tramo de carreras y ninguna tardía. Es evidencia finita del mecanismo de autorización común. Los resultados de las tres pruebas no se agregan para simular una única medición.

