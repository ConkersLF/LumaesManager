# H-06 — Evaluación del adaptador histórico (`apps/api/src/market/connection.ts`)

## Decisión en esta actividad

En cumplimiento de la Sección 15 de la remediación:
- **No se modificó** `apps/api/src/market/connection.ts`.
- **No se introdujo** compatibilidad especulativa con URN granulares ni cambios en la política operativa.

## Comportamiento actual observado

La evaluación previa y vigente sobre [`apps/api/src/market/connection.ts`](../../../../apps/api/src/market/connection.ts) confirma dos restricciones acopladas al contrato clásico heredado en `grant()`:

1. **Gramática que rechaza `/`:** la validación del string de scopes rechaza identificadores que contienen barras (`/`), carácter estructural de las URN granulares modernas de Mercado Libre (por ejemplo `.../read-only` o `.../read-write`).
2. **Validación basada en subconjuntos (`.every(...)`):** `grant()` verifica compatibilidad comparando subconjuntos de tokens clásicos sin distinguir un plano externo de permisos OAuth respecto de las capacidades operativas internas de Lumaes Manager.

## Implicaciones por componente y fase

| Área | Implicación técnica actual | Acción requerida cuando exista evidencia oficial |
| :--- | :--- | :--- |
| **F10.2B.4** | Cualquier emisión real con URN granulares (con `:` y `/`) fallaría en el adaptador histórico si recibiera el string externo directamente. | Actualizar contrato y pruebas únicamente tras acreditar los literales oficiales de Mercado Libre. |
| **Renovación futura (`refresh_token`)** | Si el endpoint `/oauth/token` devuelve URN con `/` o reordena/omita tokens clásicos en renovaciones, la validación de subconjunto podría rechazar renovaciones legítimas o malinterpretar cobertura. | Persistir/normalizar el mapeo exacto certificado entre permiso granular recibido y capacidad interna habilitada. |
| **Compatibilidad granular** | No se conoce todavía qué permisos granulares equivalen exactamente a `read`, `write`, `GET /users/me` y `offline_access`, ni cómo se excluye Mercado Pago en la respuesta real. | Mantener `validateOAuthScopes` en [`scope-policy.cjs`](../../../../infrastructure/commercial/scope-policy.cjs) estricto (`NO-GO COMERCIAL`) hasta contar con documentación o prueba oficial verificable. |
| **Permisos externos vs autorización interna** | El adaptador histórico mezcla presencia de strings OAuth con capacidades de llamada operativa. | Preservar el desacoplamiento ya reforzado en el mediador comercial (`egress.cjs` + `guard_v3.sql`), donde las capacidades operativas dependen de ventana/ruta explícita y nunca de prefijos URN. |

## Criterio para futura intervención (diferido)

Modificar `apps/api/src/market/connection.ts` queda diferido hasta que se cumplan simultáneamente:
1. Acreditación oficial de los identificadores literales granulares de Mercado Libre (`F10.2B.3B.3B`).
2. Aprobación expresa de arquitectura (`Alternativa A` vs `Alternativa B`) por el propietario.
3. Levantamiento explícito del `NO-GO COMERCIAL` para avanzar a implementación controlada en pruebas.
