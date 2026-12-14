# Inventario y decisión de reutilización

| Componente | Decisión | Razón |
|---|---|---|
| Business, User, Role, AdminSession | Reutilizar | Identidad del propietario, autorización y revocación F04 |
| Product, Listing, SaleOrder, OrderLine | Separar | Fundacionales, sin identidad de generación F09 ni historial de decisiones |
| LabListingRule y Productos v04 | Sólo Laboratorio | Reglas y flujos sintéticos históricos, sin autorización para importar |
| LabOrderProjection, LabGuide y LabContactAttempt | Sólo Laboratorio | La guía y los intentos de contacto no autorizan mensajes comerciales |
| FixtureConnection, FixtureInbox, FixtureEffect | Sólo pruebas de infraestructura | Nunca equivalen a un vendedor comercial |
| MarketConnection y MarketAudit | Reutilizar ámbito, separar auditoría | Conexión de contrato activa, sin acceso al material cifrado |
| SalesOrder, SalesLine y detalle v08 | Reutilizar proyección | Identidad y revisión de orden, paquete y cantidades. No cambiar la clasificación previa |
| classify interno de F09 | Ampliación separada | Compara exclusivamente publicación y variante con una lista transitoria. No tiene versión, desactivación ni política de predeterminados |
| scopeOf, check y BFF de administración | Reutilizar | Misma frontera de aislamiento y sesión, sin invocar el transporte |

El nuevo evaluador pertenece al módulo market. No se duplicó la descarga, proyección, gestión de identidad ni el flujo del Laboratorio. La extensión no sustituye silenciosamente lo que ve el usuario en v08. La referencia de plantilla es sólo un dato opcional, sin instrucciones finales ni motor de mensajes.
