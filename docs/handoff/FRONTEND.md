# Frontend de Lumaes Manager · transferencia a Antigravity

El propietario desarrolla un sistema para su taller mexicano de grabado láser. La primera pregunta que la interfaz debe ayudarle a contestar es qué pedido necesita instrucciones antes de su fecha de despacho. Un pedido puede mezclar piezas estándar y personalizadas. Dos piezas del mismo SKU pueden llevar nombres diferentes.

## Lectura inicial

1. Abrir la raíz completa en D:\Desarrollo\LumaesManager. Leer AGENTS.md, README.md, docs/PROJECT_STATUS.md, docs/HANDOFF.md y docs/ROADMAP.md. Consultar git status y git diff para incluir el trabajo local pendiente.
2. Leer docs/REQUIREMENTS.md, docs/UI_UX.md, docs/ARCHITECTURE.md, docs/DATABASE.md y docs/SECURITY.md. En docs/decisions/ADR.md revisar especialmente ADR-004, ADR-010 y ADR-011.
3. Contrastar el diseño con la implementación en docs/FASE_2.md, docs/SIMULATION_SCENARIOS.md y docs/INTEGRATION_MERCADOLIBRE.md. docs/TECH_STACK.md distingue versiones instaladas de propuestas futuras. Los manifiestos y pnpm-lock.yaml determinan las versiones efectivas.

## Punto de partida en código

- apps/web/app/page.tsx muestra disponibilidad, versión y ambiente. layout.tsx y styles.css definen la base visual de Next.js con React, TypeScript y Tailwind. Abrir http://127.0.0.1:3000 para ver el estado actual.
- apps/api/src/main.ts y http://127.0.0.1:3001/docs describen los diagnósticos de salud y trabajos. El receptor de avisos es técnico. Aún falta un contrato de lectura comercial para listar ventas, partidas e instrucciones. Identificar por pantalla qué campos requieren ese contrato.
- packages/contracts contiene los contratos compartidos actuales. El esquema Prisma en packages/database es una referencia de persistencia. La web obtiene los datos comerciales a través de la API.
- scripts/simulator.mjs, infrastructure/mock-mercadolibre y packages/integrations/mercadolibre permiten inspeccionar los casos ficticios. Desde la raíz, ejecutar node scripts/simulator.mjs status y, con el laboratorio activo, node scripts/simulator.mjs run B. La salida ilustra una venta pagada de dos lapiceros y una conversación con los nombres Alba y Bruno. La asociación final de nombres a piezas necesita revisión del operador.
- Para interpretar un fallo de envío, comparar accepted-lost y not-accepted. Un resultado incierto debe mostrarse como pendiente de revisión. Las llaves locales, el journal administrativo y las credenciales permanecen fuera del navegador.

## Primera entrega propuesta

Presentar al propietario el recorrido desde la lista de pedidos pendientes hasta el detalle de una partida, en escritorio y celular. Explicar con el caso B qué vería el operador, qué dato procede del simulador y qué falta en la API. Incluir carga, lista vacía, plazo desconocido y error de conexión. Conservar la distinción visual entre pago, instrucciones y producción. Usar español de México, MXN y America/Mexico_City.

Antigravity puede encargarse de la interfaz en apps/web. Codex puede encargarse de los contratos, backend y pruebas de integración que se acuerden. Antes de editar un archivo compartido, registrar quién lo está trabajando. La implementación de fase 4 sigue el alcance que autorice el propietario. Conservar los cambios locales y dejar commits y push en sus manos.
