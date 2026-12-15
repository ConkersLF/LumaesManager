# F12.4 · handoff f12 5

Propuesta futura para consolidación, sin ejecutar. Etiqueta sugerida checkpoint-f12-gestion-personalizaciones. Partir de checkpoint-f11-5-frontend-automatizacion y conservar el conjunto local F12.1 a F12.4. Revisar por ruta antes de indexar.

- Migración 15 y BuyerReply, ReplySource, ReplyAudit con recepción, conexiones y barrera de contacto.
- Migración 16 y PieceRevision, PieceSource, PieceAudit con planes, custodia y catálogo.
- Migración 17 y PieceRequirement, PieceAssessment con validación y configuración.
- Migración 18 y WorkEvent con decisiones, liberaciones y producción.
- Incluir schema.prisma, contratos, API, pruebas privadas, memoria del proyecto y documentación saneada. Separar evidencia anterior ajena. Excluir claves, estados .local, volcados y ZIP de intercambio.

Reconstruir en checkout limpio con pnpm congelado, generación Prisma, build, typecheck, lint y las 18 migraciones sobre base vacía y otra de actualización. Usar PostgreSQL, Redis, WireMock, API, Worker, Web y oauthfake en redes privadas de testing. Repetir seed y suite completa, 79 escenarios y comprobación HTTP y de navegador. Son externas y aún no versionadas work/f124/run.ps1, compose.yaml, bff.cjs y work/f121/visual.cjs. Portarlas y revisar rutas antes de exigir reproducción independiente.

Riesgos abiertos en pendientes.md. Sin claves antiguas no se reconstruyen contenidos cifrados. El checkpoint no debe incluir material criptográfico. No se inició F12.5 ni se creó commit o etiqueta.

