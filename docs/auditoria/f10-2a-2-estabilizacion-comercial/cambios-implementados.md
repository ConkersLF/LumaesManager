# Alcance del cambio local

Base main fe19971ea1e2049d212124277deab56936b335d9, árbol 857beeca977f601eceafb42d7003b6e1f524da55. Se preservó la auditoría previa sin seguimiento.

| Archivo | Cambio |
|---|---|
| apps/api/src/market/network.ts | Control de época, secretos y egreso |
| apps/api/src/market/connection.ts | Guarda de identidad |
| apps/api/src/market/operations.ts | Sitios, continuación y referencia temporal |
| apps/api/src/market/sales.ts | Cobertura, persistencia de huecos y reserva |
| apps/api/test/network.test.ts | Dos casos de política y secretos |
| apps/api/test/sales.test.ts | Cuatro casos de cobertura |
| apps/web/proxy.ts | 403 temprano en detalle exclusivo |
| scripts/frontend-check.cjs | Respuestas SSR y BFF directas |
| scripts/monitor.cjs | Chromium, caducidad, repetición, revocación y procesos |
| scripts/frontend-testing.ps1 | Perfil privado de auditoría y montaje del monitor |
| infrastructure/docker/compose.audit.yaml | Nuevo aislamiento en tres redes |

Se actualizan CHANGELOG.md, docs/PROJECT_STATUS.md y docs/HANDOFF.md. El directorio de auditoría y el ZIP contienen documentación. Sin cambios en migraciones, esquema, lanzador, componentes visuales, índice ni checkpoint. El detalle del estado comercial por requisito figura en la matriz.
