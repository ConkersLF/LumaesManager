# F10.2B.2A · Integración con `/integracion/mercadolibre`

Se inspeccionó `/integracion/mercadolibre` tanto en Next.js (`apps/web/app/integracion/mercadolibre/page.tsx`) como en el servidor comercial aislado (`infrastructure/commercial/server.cjs`).

## Adaptaciones mínimas realizadas

1. **En `infrastructure/commercial/server.cjs` (`web` comercial):**
   - `presentQuarantineView(row, flow, mlMode)` consulta únicamente columnas no secretas (`installation.stopped, mode, seller` y `flows.status, reason, identity_id, created`) con el rol `panel`.
   - Presenta de forma diferenciada y saneada los estados requeridos:
     - `Integración deshabilitada` (`stopped = true` o `mode = DESHABILITADO`).
     - `Preparación` (sin flujo en cuarentena).
     - `Autorización puntual` (`pending`, `returned`, `exchanging`).
     - `Cuenta en cuarentena` / `Cuenta en cuarentena · Identidad validada` (`held`, indicando explícitamente que no existe conexión comercial activa).
     - `Error` (`rejected` o `uncertain`, con etiqueta saneada de categoría).
     - `Revocación` (`revoked`).
   - El botón `<button type="button" disabled>Conectar</button>` permanece siempre deshabilitado y las mutaciones `POST /integracion/mercadolibre/{start,confirm,revoke}` responden `403` en `PREPARACION`.
2. **En `apps/web/lib/ml-integration.ts` y `apps/web/lib/ml-integration.test.ts`:**
   - Se añadió el presentador tipado puro `getCommercialQuarantinePresentation(...)` cubriendo los 7 estados con `commerciallyActive: false` y `connectEnabled: false`, sin alterar ninguna vista v01–v18 ni las rutas de testing.
   - `/integracion/mercadolibre` en `apps/web` sigue devolviendo `404` (`notFound()`) fuera de `testing`, protegiendo el despliegue de laboratorio.
