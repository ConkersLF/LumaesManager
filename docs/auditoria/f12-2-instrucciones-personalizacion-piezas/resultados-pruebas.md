# F12.2 · resultados pruebas

Instalación pnpm 10.34.9 offline con lockfile congelado y peers estrictos en imagen deps sin red. Generación de Prisma Client 7.10.1, build completo, typecheck y lint aprobados.

Vitest final sin paralelismo de archivos en PostgreSQL y Redis privados. 618 de 618 pruebas en 34 archivos, incluidas las 597 anteriores y 21 nuevas. El archivo private-flow.test.ts pasó 101 pruebas. Se incluyen F11.1 A–J, F11.2 A–T, F11.3 A–X, F12.1 A–T y F12.2 A–T más el cambio de regla. Laboratorio histórico 79 de 79.

- F11.3 V confirmó 100 trabajos de 200 consumidores privados, cero duplicados y cero inciertos.
- F12.1 E procesó 200 avisos con 100 únicos y 100 duplicados. Persistió 100 y correlacionó 100. Cero marcados, escrituras externas y errores.
- F12.2 Q generó 200 intentos, 100 versiones y 100 conflictos 409. Se comprobó el contenido ganador de cada revisión, sin pérdida ni duplicación, y se conservaron los recuentos de SendKey, SendAudit, intenciones y llamadas. G rechazó un cruce de rangos y una definición individual duplicada.
- S volvió a leer tres originales bajo legado, v1 y v2 tras recargar los archivos. Las tres reentregas conservaron identidad. Se detectaron sobres truncados y huellas discrepantes. T conservó evidencia ante ausencia o sustitución de material.
- BFF comprobado con sesión privada. HTTP 200 en listado, 400 ante identidad añadida, 404 en objetivos inexistentes, 403 por origen y 401 sin sesión y después del cierre. Se verificó no-store. Las lecturas descifradas y escrituras se ensayaron en el dominio con PostgreSQL.

Incidencias resueltas durante el desarrollo. Se reforzó la validación JSON, se ajustaron dos fixtures y la comprobación de caracteres de control. La sonda HTTP descubrió un 503 por ausencia de source, corregido en la API y cubierto por aserción. Una repetición inmediata recibió 429 al compartir la ventana global de autenticación. Se esperó su vencimiento natural y se repitió la suite entera sin cambios ni excepciones.

Para repetir usar una composición aislada de frontend-testing.ps1 con Regression y Audit, identificador y redes libres, init, build, start y seed. Ejecutar test y scenarios con la ventana de autenticación disponible. Las sondas HTTP y de navegador se ejecutaron desde el espacio externo de auditoría work/f122/bff.cjs y work/f121/visual.cjs. No se incluyen ejecutables ni registros crudos en el intercambio.

La suite final tardó 85,86 segundos. Chromium Linux verificó 15 destinos representativos de UI v01 a v14 en 1366 × 768 y 390 × 844, en temas claro y oscuro. Pasaron 60 comprobaciones con 52 llamadas administrativas sin error. Se comprobó carga, contenido esperado, foco y desbordamiento horizontal. No es una certificación exhaustiva de accesibilidad.

