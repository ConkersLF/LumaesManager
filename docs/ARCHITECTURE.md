# Arquitectura del sistema

## Actualización vigente · Post-recuperación (2026-12-20)

El sistema mantiene una separación física y lógica estricta entre dos superficies de ejecución:

1. **Aplicación principal y laboratorio sintético (`apps/web`, `apps/api`, `apps/worker`, `packages/*`):** monolito modular con `18` migraciones Prisma en `lumaes_test` y extensiones SQL aditivas (`f131.sql` para `sales-reader`, `f132.sql` para procesamiento autónomo sintético y `f1371a.sql` para `public."ApiUsageAudit"` con rol de solo lectura `lumaes_audit_ro`). Opera exclusivamente con `APP_ENV=testing` / `development` y `ML_MODE=disabled` (WireMock + `oauthfake`).
2. **Entorno comercial mínimo aislado (`infrastructure/commercial/`, `infrastructure/docker/compose.commercial*.yaml`):** servicios dedicados (`web`, `proxy` mTLS, `api`, `receiver`, `postgres` `quarantine`, `redis`, `connector` Cloudflare Tunnel y mediador `egress` opcional bajo `guard_v2.sql`/`guard_v3.sql`), redes `internal: true` y cero puertos publicados al host. El conector de `lumaes-commercial` dirige el tráfico al proxy por TLS. Solo el panel y las rutas de API definidas en [tunnel.yml](../infrastructure/commercial/tunnel.yml) se envían al origen. El mediador de egreso está inactivo.

## Actualización vigente · Fase 3

El perfil local de simulación añade WireMock a la red interna y extiende el puente de loopback. Un proceso efímero ejecutado en api configura escenarios y emite avisos al controlador técnico. El adaptador .mts está en packages/integrations/mercadolibre. Dominio y worker conservan sus límites. [Escenarios](SIMULATION_SCENARIOS.md).


**Base ejecutable de F2.** La pantalla Next consulta readiness en el servidor. Nest/Fastify consulta PostgreSQL y BullMQ; el worker solo procesa tareas de diagnóstico. Compose publica cuatro puertos mediante un servicio TCP de acceso local. Las redes, límites y evidencia están en el [informe](FASE_2.md). Los módulos comerciales siguientes representan el diseño futuro.
Un negocio, un modelo transaccional y tres procesos desplegables. Next.js entrega navegación y formularios. NestJS/Fastify expone REST y autentica. El worker importa los mismos casos de uso y ejecuta conciliación, reglas y trabajos BullMQ. PostgreSQL contiene el estado recuperable. Redis transporta identificadores de trabajo. El navegador solo conversa con la API para datos comerciales.

## Límites de dominio
| Módulo | Datos y decisiones propios | Interacción |
|---|---|---|
| Ventas | Pedido, pago, partidas, envío, cancelación y plazos oficiales | Emite cambio comercial normalizado |
| Publicaciones | Referencias del canal, variantes, SKU y política de personalización | Resuelve cada línea y la plantilla aplicable |
| Conversaciones | Hilos, asociación a paquetes/pedidos y mensajes | Entrega respuestas deduplicadas a personalización |
| Automatizaciones | Versiones de reglas, evaluaciones, intenciones y seguimiento | Consulta elegibilidad; delega efectos al puerto del canal |
| Personalización | Texto, fuente, referencias, revisión y conformidad | Libera versión confirmada a producción |
| Producción | Operaciones, prioridad, control de calidad y empaque | Consume especificación congelada y reserva |
| Inventario | Catálogo, saldos, reservas y movimientos | Publica faltantes y previsiones |
| Dashboard | Proyecciones de ventas, cola y vencimientos | Lee vistas paginadas; enlaza al registro propietario |
| Notificaciones | Alertas internas, deduplicación, preferencias y lectura | Recibe eventos del dominio; push en F8 |
| Configuración | Identidad, permisos, integración y parámetros | Autoriza y audita cambios sensibles |
| Laboratorio | Escenarios, reloj y datos ficticios | Solo desarrollo/testing; invoca contratos internos |

## Dependencias y escalado
Controlador → caso de uso → dominio y puertos. Adaptadores Prisma, BullMQ y canal se inyectan al componer API y worker. El dominio desconoce DTO externos. Cada módulo controla escrituras propias; para operaciones atómicas se comparte unidad de trabajo. Compartir esquemas públicos en contracts, configuración validada en config, utilidades puras en shared y componentes web en ui. Evitar imports entre aplicaciones y exportación de modelos Prisma al navegador.

El sondeo paginado satisface el tablero inicial. Medir frescura antes de introducir SSE; WebSocket requeriría interacción bidireccional justificada. Escalar primero workers limitando concurrencia por cuenta y presupuesto del canal. Índices y lotes acotados antes de réplicas. Trazar latencias por etapa y claves de correlación. [Diagramas](diagrams/ARQUITECTURA.md) · [ADR](decisions/ADR.md) · [Flujo transaccional](AUTOMATION.md).
