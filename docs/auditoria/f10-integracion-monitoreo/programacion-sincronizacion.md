# Programación de ventas

Operations.schedule usa bloqueo consultivo transaccional por ámbito, lectura de SalesCursor y reloj inyectable. Se probó con 100 pares de intentos para la misma ventana. Solo uno avanzó por par. La sesión que mantiene el bloqueo requiere una conexión adicional de base durante la página. No planificar con un pool de una sola conexión.

La ventana inicial por defecto es 24 horas, configurable entre 1 y 168. Incremental con solapamiento de cinco minutos y una posición por página. Una página de hasta diez resultados por turno. Cada tres minutos supone hasta 20 búsquedas nominales por hora de ejecución continua, más detalles, reintentos y recuperación. Es una propuesta para volumen pequeño. Medir cuota y antigüedad tras aprobación antes de aumentar frecuencia.

La llamada inicial es explícita. No se importa todo el historial. La programación limita trabajo por turno, conserva el cursor solo tras persistencia y admite cancelación. Una ventana con muchas páginas puede tardar en completarse. No hay cuota universal asumida.
