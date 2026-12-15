# F12.4 · resultados pruebas

Instalación offline con lockfile congelado y peers estrictos, generación Prisma, compilación Docker, build, typecheck y lint aprobados. La primera compilación requirió corregir el estrechamiento de tipo del límite de página. Tras el último ajuste se repitió la suite completa sin paralelismo de archivos. Resultado final de Vitest en 112,51 s, 680 de 680 en 34 archivos. Se conservaron 647 pruebas anteriores y se añadieron 33. El flujo privado aprobó 163 pruebas.

Se cubrieron F11.1, F11.2, F11.3, F12.1, F12.2, F12.3 y F12.4 A–AD. La prueba de transmisión histórica usa el proveedor simulado. No hubo mensajes a compradores. El laboratorio aprobó 79 de 79 escenarios. Ver [carreras](concurrencia-idempotencia.md) y [métricas](rendimiento-compras-grandes.md).

El BFF comprobó no-store, consulta, corrección local, recibo repetido, una sola entrada en el historial, 409 con versión obsoleta, 400 por identidad manipulada, 404 por línea ajena, 403 por origen y 401 tras cerrar sesión. Chromium Linux recorrió 15 destinos representativos de UI v01 a v14 en claro y oscuro a 1366 × 768 y 390 × 844. Pasaron 60 comprobaciones y 52 llamadas administrativas sin error. No constituye una certificación exhaustiva de experiencia visual.

Para reproducir usar una composición aislada con Regression y Audit, identificador y redes libres. Ejecutar init, build, start, seed, test y scenarios respetando la ventana de autenticación. Las sondas externas y la actualización desde el estado F12.3 se describen en handoff-f12-5.md y migraciones.md.

