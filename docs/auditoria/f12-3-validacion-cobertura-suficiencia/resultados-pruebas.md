# F12.3 · resultados pruebas

Se ejecutaron instalación pnpm offline con lockfile congelado y peers estrictos, generación Prisma, build Docker, compilación, typecheck y lint. Se retiró una importación sin uso detectada en la primera pasada y se repitió la validación completa. La suite final Vitest sin paralelismo de archivos aprobó 647 pruebas en 34 archivos en 89,28 segundos, incluidas las 618 previas y 29 nuevas. No se sumaron corridas parciales.

Se verificaron las series de F11.1, F11.2, F11.3, F12.1, F12.2 y F12.3 A–Z. El archivo private-flow.test.ts aprobó 130 pruebas. La transmisión privada confirmó 100 trabajos sin duplicaciones. La recepción procesó 200 avisos, 100 únicos y 100 duplicados, sin marcados ni escrituras externas. El laboratorio aprobó 79 de 79 escenarios. Ver [concurrencia](concurrencia-integridad.md) y [escala](rendimiento-compras-grandes.md).

La sonda de BFF verificó no-store, cálculo sin persistir, alta explícita, historial, 409 ante huella incorrecta, 400 por inyección de identidad, 404 por línea ajena, 403 por origen y 401 sin sesión o tras cierre. Chromium comprobó 15 destinos de UI v01 a v14 en 1366 × 768 y 390 × 844 bajo ambos temas. Pasaron 60 comprobaciones y 52 llamadas administrativas sin error. Es una regresión representativa.

Para repetir usar frontend-testing.ps1 adaptado a un identificador y redes libres con Regression y Audit. Ejecutar init, build, start, seed, test y scenarios en recursos privados nuevos. Las sondas auxiliares externas están en work/f123/bff.cjs y work/f121/visual.cjs. La prueba de migración sobre datos requiere preparar primero el estado F12.2, ejecutar la suite privada anterior y después aplicar la migración nueva. No se incluyen ejecutables en el paquete.

