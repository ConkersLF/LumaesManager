# F11.5.1 · validacion migraciones

Se aplicaron las trece migraciones originales en lumaes_test y el seed del séptimo checkpoint. El primer intento de fixture aislado no resolvía web. Se iniciaron Web y API del padre en la misma composición y se ejecutó private-flow.test.ts (30/30) para poblar las tablas mediante el dominio. Se detuvieron ambas aplicaciones antes de migrar.

| Tabla | Filas previas conservadas |
|---|---:|
| CatalogProduct |38|
| CatalogRule |23|
| CatalogEvaluation |139|
| DecisionTemplate |2|
| DecisionEvidence |136|
| DecisionRecord |136|
| SendIntent |128|
| SendKey |385|
| SendAudit |765|

En 39 tablas de negocio se compararon cantidades y MD5 del agregado ordenado de filas JSONB en las columnas comunes antes y después del deploy de 202612140001_admin_templates. Cero diferencias. Se excluyeron _prisma_migrations y las columnas nuevas series, reason y action. No se extrapola a otras bases.

En lumaes_fresh se desplegaron las 14 migraciones desde vacío. Ambas bases terminaron con 14 migraciones, 479 restricciones públicas validadas incluidas 38 FK, market_disabled vigente y 87 índices válidos. Presentes template_series, evaluation_orders e intent_timeline. Prisma Client generado. Ninguna migración editada.
