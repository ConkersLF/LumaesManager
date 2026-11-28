# Laboratorio de Mercado Libre

## Actualización vigente · Fase 3

Implementación local disponible. El índice operativo, los comandos comprobados, la colección Bruno y el catálogo de 74 escenarios están en [fase 3](SIMULATION_SCENARIOS.md). El resto del documento conserva el diseño de partida.

WireMock sirve HTTP determinista en red privada de desarrollo/pruebas. Un generador futuro del laboratorio prepara fixtures, adelanta un reloj inyectado y entrega avisos a la entrada normal del backend. Usar cuentas sintéticas, semilla, ID de escenario, historial de solicitudes y reset por prueba. El simulador es propio de Lumaes. La conformidad con el proveedor se verificará por separado con usuarios de prueba autorizados.

Contrato interno orientativo: consultarVenta(ref) devuelve estado, pago, partidas y referencias; consultarElegibilidad(hilo, propósito) devuelve permitida, denegada o desconocida y restricciones; enviar(intención) devuelve confirmación, rechazo o incertidumbre; consultarConversacion devuelve mensajes y evidencia de completitud si existe. El juego de datos incluye un pack mixto con dos pedidos, una variante desconocida y dos líneas personalizadas. Los contratos son del dominio.

| Escenario simulado | Resultado observable esperado |
|---|---|
| Pagada, pendiente, estándar, personalizada o mixta | Solo líneas elegibles pagadas abren solicitudes de grabado |
| Respuesta inmediata o silencio | Una revisión asociada o alerta interna al vencer el reloj |
| Duplicado, eventos invertidos, cancelación | Un pedido coherente; no revivir tareas canceladas |
| Token expirado, 401 persistente | Una renovación coordinada y luego intervención |
| 403, mensajería denegada o capacidad desconocida | Cero despachos e historial de decisión |
| 429, 500 en lectura, timeout antes de lectura y desconexión temporal | Respetar presupuesto y recuperar sin bloquear el receptor |
| Envío aceptado y respuesta perdida, 500 durante escritura | WireMock conserva evidencia; el sistema concilia antes de repetir |
| Caída tras commit, cola perdida o reinicio del worker en curso | Outbox recuperable; intención en curso expirada va a conciliación |
| Ventas simultáneas en cuentas, pedidos o pack compartido | Aislamiento por cuenta, un efecto por propósito y ausencia de bloqueo global |
| Interrupción larga y posterior recuperación | Barrido paginado rescata ventas omitidas, incluso si el aviso nunca llega |

Desarrollo/testing admiten únicamente el host WireMock por configuración validada y red sin egreso para procesos de integración. Sin credenciales reales ni proxy de grabación/passthrough. Puerto 8085 de administración opcional y solo loopback. Testing crea instancia y BD independientes por suite. Producción excluye generador, rutas, semillas y adaptador ficticio; validar error de inicio ante mezcla de ambientes. Los mismos tests de contrato se aplican al adaptador real únicamente bajo autorización futura.
