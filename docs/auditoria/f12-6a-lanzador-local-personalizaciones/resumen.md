# F12.6A · resumen

15 de diciembre de 2026. Personalizaciones F12 disponible en Windows mediante scripts/actualizar-lumaes.bat. El proyecto lumaf12local queda iniciado. Usar 10 para abrir y 9 después de detenerlo. El acceso HTTPS sólo se publica en 127.0.0.1:3450. Se mantiene la integración comercial deshabilitada.

Se extendieron actualizar-lumaes.bat, lumaes-local.ps1, frontend-testing.ps1, frontend-data.cjs, frontend-edge.cjs y local-https.cjs bajo scripts. Se agregaron f12-custody.cjs y f12-read.cjs. Los ajustes web se limitan a ContractWorkApprovalClient.tsx, ContractWorkProductionClient.tsx y WorkApprovalDialogs.tsx bajo apps/web/components, y work-approval-contract.ts, work-production-contract.ts y work-production-contract.test.ts bajo apps/web/lib. Se actualizaron guía local, estado, transferencia e historial. El backend, el BFF y las migraciones permanecen sin modificaciones.

La suite final pasó 724 pruebas. Edge validó acceso, recorridos y recuperación. La venta 86020 muestra el resultado persistido de 500 piezas. Ver [guía de pruebas](guia-pruebas-propietario.md), [resultados](resultados-pruebas.md) y [límites](pendientes.md). No se registró checkpoint ni se inició otra fase.

