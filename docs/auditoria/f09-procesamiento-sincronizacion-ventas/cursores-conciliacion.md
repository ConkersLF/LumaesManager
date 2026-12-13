# Frontera confirmada

SalesCursor separa ámbito, modo y tópico. Guarda última ejecución, intervalo solicitado, último offset persistido, siguiente posición, total, firmas, versión, error, hueco y fin. La ventana incremental efectiva incluye el margen documentado. Las señales de la página y la posición se confirman en una sola transacción. El cursor acredita persistencia de las obligaciones. Su finalización comercial se revisa aparte.

Dos intentos concurrentes no pueden confirmar la misma versión. Un fallo antes de confirmar revierte la página y registra estado de recuperación sin adelantar la posición. Un fallo después de confirmar retoma la siguiente página. Una página incompleta, repetida o con total cambiante obliga a reiniciar la ventana en la siguiente invocación. Las repeticiones son seguras por la identidad del efecto. Los huecos históricos necesitan seguimiento operativo.

La conciliación encola todos los resultados autorizados. El detalle permite insertar ausentes, actualizar versiones más recientes y detectar conflictos. Las filas no devueltas permanecen intactas. No se infiere cancelación. Las observaciones sin versión comparable requieren revisión manual.
