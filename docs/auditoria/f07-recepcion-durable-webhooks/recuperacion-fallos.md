# Matriz de recuperación de R2

| Punto de corte | Evidencia y resultado |
|---|---|
| 1. Commit antes de respuesta | Proceso hijo Fastify sobre loopback, mismo registro de ruta, salida 77 tras commit. El cliente perdió la respuesta. La fila quedó pendiente y el reenvío sumó un duplicado |
| 2. Redis detenido | En lumaf07e se detuvo el contenedor Redis. Un POST válido quedó persistido y recibió 200. Con el despachador activo se observó queue_unavailable y PENDING. Tras recuperar Redis se confirmó el efecto |
| 3. Antes de publicar | El hijo terminó en la barrera reserved antes de queue.add. Sin trabajo en Redis. Nueva reserva tras adelantar vencimiento |
| 4. Después de publicar | Salida en published antes de marcar QUEUED. Se constató el job real. Se retiró solo el job de prueba, se recuperó el recibo y se rechazó la reserva anterior |
| 5. Pérdida de job marcado | Se retiró de Redis un trabajo sintético tras QUEUED. Vencimiento controlado y nueva publicación desde PostgreSQL. El propietario obsoleto no pudo cerrar |
| 6. Worker antes de procesar | BullMQ entregó a un hijo que terminó en before. Recuperación mediante reserva nueva y un efecto |
| 7. Worker después del efecto | Terminación en committed. DONE impidió reservar otra vez y se conservó el único marcador |
| 8. Reentrega | Misma referencia y versión anterior devuelven falso al consumidor tras el cierre |
| 9. Dos despachadores | Dos clientes Prisma compitieron por el mismo ID. Una reserva por ciclo |
| 10. Propietario obsoleto | Se adelantó due mientras se conservaba el ticket del primer proceso y se otorgó otra reserva. El ticket anterior no cambió el estado de la nueva |
| 11. PostgreSQL detenido | Se detuvo el contenedor de la base aislada. HTTP 503. Al reanudar se conservó el recuento anterior |
| 12. Duplicado en procesamiento | Dos consumidores bloqueados en la barrera before. Tercera entrega HTTP antes de liberar ambos. Un solo ganador |

Los cuatro cortes de despacho y consumo y el corte HTTP se verificaron con terminación deliberada de procesos hijos. Se aceleró la expiración actualizando due de las filas de prueba, sin esperas arbitrarias. Los ciclos emplean dos clientes y dos llamadas coordinadas a las funciones reales con Redis y PostgreSQL. La carga complementaria usó dos procesos inbox. Las pruebas de servicios detenidos son maniobras adicionales de Docker, no simulan pérdida de disco, particiones o failover de un clúster.

En lumaf07z el barrido tras Vitest terminó con 115 obligaciones, 113 DONE, dos FAILED previstos y 113 efectos. Estos conteos se mantuvieron al reiniciar dos procesos inbox. Los dos fallos son el permanente y el que agotó cinco intentos. No se ocultaron ni borraron.
