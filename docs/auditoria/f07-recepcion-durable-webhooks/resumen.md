# F07 · Recepción durable de notificaciones sintéticas

Se implementó POST /webhooks/mercadolibre para testing explícito con cuatro tópicos, almacenamiento transaccional de recibo y obligación, despacho recuperable a BullMQ, efecto local idempotente y diagnóstico protegido. Se mantuvo la interfaz v06 y no se habilitaron conexiones comerciales.

R2 queda mitigado para la nueva ruta sintética. La recepción puede responder 200 cuando Redis está detenido y devuelve 503 si PostgreSQL no confirma. El simulador histórico y los riesgos de operación comercial siguen separados. La deduplicación requiere una identidad estable. Sin ella se conserva cada entrega para evitar pérdida de cambios.

Pasaron 237 pruebas de 19 archivos y 79 escenarios. La octava migración se validó desde cero y desde siete. Los 100 ciclos controlados dieron 100 efectos para 100 avisos únicos y 200 duplicados. En la serie final de 500 solicitudes concurrentes en grupos de diez se observó p99 de 65,242 ms y máximo de 89,593 ms. Sin errores ni excesos de 500 ms.

Consultar [arquitectura y fuentes](arquitectura-webhooks.md), [fallos](recuperacion-fallos.md), [rendimiento](resultados-rendimiento.md), [regresión](resultados-pruebas.md) y [pendientes](pendientes.md). No se creó commit ni etiqueta. No se inició F08.
