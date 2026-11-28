# Transferencia al siguiente agente

## Actualización vigente · Fase 3

Última actividad: simulación HTTP y webhooks con WireMock. Usar únicamente la raíz D:\Desarrollo\LumaesManager. Seguir [ejemplo y comandos](SIMULATION_SCENARIOS.md). Se preservaron cambios locales. F4 queda pendiente de autorización expresa. Evitar restablecer la BD o Redis para repetir casos.

Última intervención: implementación de F2 en el repositorio local. Revisar primero el [informe de pruebas y operación](FASE_2.md). Revisar y entregar cambios locales; el propietario publica en GitHub. El árbol comenzó vacío; ahora contiene diseño y criterios de aceptación. Consultar [estado](PROJECT_STATUS.md), [ADR](decisions/ADR.md), [diagrama y secuencias](diagrams/ARQUITECTURA.md) y [roadmap](ROADMAP.md) después de las instrucciones raíz.

El recorrido prioritario parte de un aviso durable, consulta venta vigente, clasifica partidas y evalúa elegibilidad por conversación. El caso ambiguo suspende reenvíos. Comprobar en la futura implementación la unicidad comercial aunque se repita el aviso o cambie la versión de regla. La evidencia de motivos documentados no concede un permiso efectivo al vendedor.

Próxima actividad autorizada: revisión local de F2. El propietario decide los commits y realiza los push. F3 espera orden expresa. La semántica real del canal y los umbrales de producción siguen pendientes. Ver [riesgos](RISKS.md) y [acta](handoff/VERIFICACION.md).

Conservar raíz D:, separación de servicios y almacenamiento, datos ficticios y automatizaciones apagadas. Sin modificaciones de sistema, túneles, rem.lumaes.store ni recursos de otros proyectos. No sustituir tecnología ni anticipar otra fase sin documentar y obtener la autorización que corresponda. Un solo agente por archivo.

Contexto para la colaboración de Antigravity en el frontend: [guía de transferencia](handoff/FRONTEND.md).
