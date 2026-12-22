# Pendientes posteriores a la remediación

## 1. Bloqueos externos y decisiones comerciales pendientes

- **Contrato oficial de permisos granulares de Mercado Libre (`F10.2B.3B.3B` en `NO-GO`):**
  - Siguen sin acreditación oficial los literales URN exactos para `read`, `write`, `GET /users/me`, la representación de `offline_access` y la exclusión explícita de permisos de Mercado Pago bajo el esquema granular.
  - En Mercado Libre Developers (`Productos → Autenticación y autorización → Lumaes Manager`), el formulario de soporte continúa bloqueado por exigir certificación del **Developer Partner Program**. No se abrió ticket ni existe consulta pendiente de respuesta.
  - La autorización anterior fue revocada por el propietario; no se realizó ni debe realizarse un tercer consentimiento real mientras permanezca el `NO-GO COMERCIAL`.
- **Autorización comercial (`lumaescommercial`):**
  - Permanece en `PREPARACION`, Generación 1, con Client Secret diferido y sin autorización vinculada.
  - Se mantiene bloqueado el paso a `F10.2B.3B.3C` funcional, `F10.2B.3B.4`, `F10.2B.4` y `F13.3`.

## 2. Pendiente privado del propietario (`H-07`)

- Ejecutar el procedimiento privado documentado en [`instrucciones-custodia-externa.md`](instrucciones-custodia-externa.md):
  - Copiar `D:\RespaldosLumaes\` (respaldos `.box` del 17 y 20 de diciembre) a soporte externo cifrado.
  - Copiar las claves de recuperación de `C:\Users\Conkers\.lumaes-custodia\` a un medio externo cifrado **separado** de los `.box`.
  - Mantener la credencial del túnel Cloudflare aislada tanto del `.box` como del llavero de base de datos.
  - Registrar privadamente la correspondencia clave ↔ respaldo.
- No marcar `H-07` completado hasta recibir confirmación expresa del propietario.

## 3. Pendientes técnicos diferidos fuera de alcance actual

- **`H-06` (`apps/api/src/market/connection.ts`):** mantener sin cambios hasta acreditar los scopes granulares oficiales y aprobar la arquitectura (`Alternativa A` vs `Alternativa B`).
- **Purga física futura de `flows.scope` vencidos (> 7 días):** evaluar su autorización explícita en fase posterior sin alterar historial de `api_audit` ni respaldos existentes.
- **Incidencia visual menor de `favicon`:** registrada documentalmente sin modificar el frontend en esta intervención.
- **Auditoría dirigida posterior por Codex:** guía focalizada disponible en [`auditoria-dirigida-codex.md`](auditoria-dirigida-codex.md).
- **Actividades de desarrollo privado ejecutables en paralelo sin OAuth real (pendientes de orden posterior):** recuperación de `lumaf12local`, `lumareg102`, `lumaes-manager`, evolución de panel administrativo/monitorización en testing y ensayos de continuidad operacional.
