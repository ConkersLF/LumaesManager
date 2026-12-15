# F12.6 · resultados pruebas

Suite final única con Vitest en lumaaudit131, 689/689 en 34 archivos, 172 del flujo privado, duración 126.08 s. Se conservaron 684 previas y se añadieron cinco sobre fragmentación y custodia, historial anterior, horario civil, validación de filtros y escala SQL. Pasaron instalación offline congelada, generación Prisma, build, typecheck y lint. Laboratorio 79 PASS. Regresiones de F11.1–3 y F12.1–4 incluidas. Chromium con 1366 y 390 en claro y oscuro, 60 comprobaciones y 52 llamadas administrativas sin errores. UI v01–14 sin cambios.

|Casos|Evidencia|
|---|---|
|A–E|86001 visible, 86002 asigna 15/20, 86003 cobertura 100 y suficiencia 75, estándar 0 y ambigua REVIEW|
|F–I|86006 READY, 86007 sólo aprobada, 86008 liberada, 86015 calidad pendiente|
|J–M|86010 incidencia concurrente, 86015 reposición sin alterar 20, 86011 conserva grabado, 86012 completada, 86013 cancelada|
|N–P|60 ventas en páginas 50 y 10 con indicadores idénticos, filtro combinado devuelve 1, período anterior vacío|
|Q–R|86016 verificación histórica suspendida y acceso desde otra venta 404|
|S–V|100 ciclos de dos editores, replay de trabajo, revocación y claves ausentes|
|W–Z|86019 aviso y archivo sin verificar, bandeja sin contenido, diario 50/100, contadores sin variación|

Bandeja f12 con 42 WAITING, 1 PARTIAL, 1 INCOMPLETE, 2 REVIEW, 3 READY, 1 APPROVED, 2 RELEASED y una por cada categoría PREPARING, ENGRAVING, QUALITY, INCIDENT, SUSPENDED, COMPLETED, CANCELLED y STANDARD. Indicadores independientes de 9 aprobadas, 7 liberadas, 4 en producción, 3 en revisión, 46 con déficit conocido, 1 con incidencia y 1 con aviso pendiente. 140 unidades liberadas y 20 verificadas vigentes. Totales elegibles, asignadas, suficientes y pendientes null por clasificación ambigua.

Antes y después de bandeja e históricos no cambiaron BuyerReply, ReplySource, PieceRevision, PieceAssessment, WorkEvent, DecisionRecord, SendIntent, SendKey, SendAudit ni las llamadas al proveedor privado. F11.3 registró 100 ciclos sin duplicados, F12.1 recibió 200 avisos con 100 únicos y 0 marcados. F12.3 obtuvo 50 persistencias y 50 conflictos sin falsos vigentes. F12.4 registró 114 confirmaciones, 72 conflictos y 14 repeticiones en 100 carreras.

La primera sonda empty interrumpió la cadena con una aserción sin diagnóstico preciso. Al retomar, oauthfake y WireMock estaban detenidos con 255. Se reanudó la misma composición y pasaron empty, exceptions, f12 y probe. Se volvió a verificar 503 y lectura tras reinicio. No se sumaron ejecuciones de Vitest. Al cierre los siete contenedores quedaron exited sin OOM ni puertos publicados. Web, API y WireMock terminaron con 143 y worker, oauthfake, PostgreSQL y Redis con 0. Se conservaron los volúmenes. lumaaudit130 se encontró detenido y permaneció sin intervención.
