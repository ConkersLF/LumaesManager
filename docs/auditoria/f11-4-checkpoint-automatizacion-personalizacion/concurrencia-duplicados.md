# F11.4 · concurrencia duplicados

F11.2 P ejecutó 200 llamadas en 100 pares con 100 decisiones distintas y sin borradores duplicados, conflictos ni errores. F11.3 V creó 100 intenciones y 100 trabajos BullMQ. El ensayo retiró los trabajos y enfrentó directamente a dos consumidores por ticket. En cada par hubo un ganador y un intento. El conjunto de identificadores observado en HTTPS coincidió con las 100 intenciones, con 100 confirmaciones y cero reintentos, duplicados o inciertos. La consulta agrupada por intención no encontró más de un SENDING.

SendKey persiste claves por sujeto, conversación y órdenes bajo ownerKey con bloqueo transaccional. Plantilla, versión de regla y generación no integran esas claves. Q cambia la conexión, rechaza el ticket y el acceso al historial anterior y bloquea la compra repetida. R invalida por cambio de regla. La supervivencia al cambio de plantilla se apoya también en la estructura de las claves. No existe garantía universal de entrega única.
