# Historial de cambios

## Actualización vigente · Fase 3

2026-11-28 · Fase 3. WireMock 3.13.2, adaptador aislado, receptor de notificaciones sintéticas, 74 escenarios, inspección de historial y colección Bruno. Sin cambios en el esquema de F2.


## 0.1.0 · 2026-11-28 · Infraestructura y base de datos
Monorepo pnpm, web de estado, API técnica, worker BullMQ, datos ficticios, migración inicial, pruebas y recuperación local. Se corrigieron permisos DDL, publicación en loopback y espera de la conexión de la cola. [Informe y operación](docs/FASE_2.md).

## 2026-11-28 · Flujo de trabajo con Git
El propietario publicó el primer commit y reservó para sí la publicación de cambios posteriores. Se actualizaron las instrucciones de trabajo y transferencia.

## 2026-11-28 · Arquitectura inicial · Fase 1
Primera entrega documental, sin versión semántica de aplicación. Se reservaron procesos, paquetes, infraestructura y pruebas. Se definieron requisitos, modelo lógico, estados, motivos de contacto, recuperación de trabajos, simulación y transferencia entre agentes.

Decisiones propuestas en [ADR](docs/decisions/ADR.md). Se distinguió el Node del host del runtime de Codex y se dejó pendiente la selección compatible con Prisma. El alcance de mensajería real sigue condicionado a permisos y restricciones por operación. La revisión inicial se recoge en [verificación](docs/handoff/VERIFICACION.md).

Contexto para la colaboración de Antigravity en el frontend: [guía de transferencia](docs/handoff/FRONTEND.md).
