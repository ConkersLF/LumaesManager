# F12.5 · regresion bff frontend

El BFF POST /api/admin/catalog se probó en privado con cookie de prueba, sesión OWNER y mismo origen. Se exigió no-store. La sonda obtuvo 200 en operaciones permitidas, 400 por identidad añadida, venta numérica y página excesiva, 401 sin sesión y después de logout, 403 por origen, 404 por ids ajenos, 409 por huella o versión incompatibles y 413 por un cuerpo superior a 4096 bytes. Se comprobó idempotencia HTTP de una corrección y un único registro histórico.

replyPage, pieceList, assessmentPreview, assessmentSave, assessmentHistory, workStatus, workMessages, workApply y workHistory se ejercitaron con éxito en HTTP. Las rutas de mensaje, pieza y ordinal con objetivos inexistentes verificaron rechazo. La lectura de contenido real de prueba, la edición, la importación, las evaluaciones y el ciclo completo se comprobaron con el servicio de catálogo y PostgreSQL en Vitest. No se atribuye al navegador el descifrado de un conjunto completo de grabados.

Chromium Linux recorrió login y 14 destinos representativos de UI v01 a v14, incluidos productos, reglas, plantillas, pedidos, personalización, historial, monitoreo y automatizaciones. Se comprobó navegación, foco, tema, contenido esperado y desbordamiento en 1366 × 768 y 390 × 844, claro y oscuro, con login y logout. 60 controles aprobados y 52 llamadas administrativas sin error. No se ejecutó Edge de Windows.

