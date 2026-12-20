# F10.2B.3B.3B · Identificación del contrato real de permisos granulares

**Fecha:** 17 de diciembre de 2026  
**Decisión de cierre:** **NO-GO** (sin evidencia oficial ni local suficiente para acreditar el contrato granular exacto de `Lumaes Manager`, App ID `1932960715884204`).

## Alcance ejecutado

Se completó la investigación documental y arquitectónica sobre la base concluida en `F10.2B.3B.3A` (`lumaescommercial:f10-2b-3b-3a` en espera de acreditación, sin desplegar), revisando íntegramente los 20 documentos de [f10-2b-3b-3a-remediacion-scopes-granulares](../f10-2b-3b-3a-remediacion-scopes-granulares/resumen.md), la evidencia histórica del repositorio, el código comercial vigente (`scope-policy.cjs`, `scope-review.cjs`, `oauth.cjs`, `egress.cjs`, `guard_v3.sql`, `admin.cjs`, `schema.sql`), la documentación oficial de Mercado Libre Developers (México, Argentina y Brasil vía resultados indexados) y `RFC 6749`.

## Hallazgos centrales

1. **Ausencia de catálogo URN público oficial:** Ni `developers.mercadolibre.com.mx`, ni `.com.ar`, ni `.com.br` publican una tabla oficial que traduzca los módulos funcionales del DevCenter (*Usuarios*, *Comunicación pre y posventa*, *Venta y envío de productos*, *Facturación de ventas* y *offline_access*) en cadenas exactas `urn:...`.
2. **Insuficiencia de evidencia local:** El repositorio documenta los permisos funcionales aprobados de `1932960715884204` y conserva los dos rechazos reales históricos (`scope_invalid` en `F10.2B.3B.2` y `scope_unexpected` de `375` caracteres en `F10.2B.3B.3`), sin registros recuperables de los tokens exactos devueltos por Mercado Libre.
3. **Limitación estructural del diagnóstico `3B.3A`:** [scope-policy.cjs](../../../infrastructure/commercial/scope-policy.cjs#L8-L66) preserva en claro únicamente tokens `urn:<ns>:<sub>:<res>:/read-only` o `/read-write` de tres segmentos acotados; cualquier otra estructura URN u opaca se registra solo como huella HMAC no reversible, `rekey` no recifra `flows.scope` y no existe purga física automática tras siete días.
4. **Implicación arquitectónica en el mediador:** [egress.cjs](../../../infrastructure/commercial/egress.cjs#L469-L475) invoca también `validateOAuthScopes` de forma independiente antes de vincular el `access_token` para `GET /users/me`, por lo que `oauth.cjs` y `egress.cjs` comparten obligatoriamente la política de [scope-policy.cjs](../../../infrastructure/commercial/scope-policy.cjs).
5. **Estado protegido intacto:** `lumaescommercial` permanece en `PREPARACION`, `generation = 1`, `stopped = false`, egreso detenido, `CLIENT_SECRET_OK`, `EGRESS_FILES_OK`, cero puertos publicados y sin nuevas llamadas externas ni cambios funcionales.

[Decisión NO-GO](decision-go-no-go.md) · [Documentación oficial](investigacion-documentacion-oficial.md) · [Consulta soporte ML](consulta-soporte-mercadolibre.md) · [Alternativas arquitectónicas](alternativas-arquitectonicas.md)
