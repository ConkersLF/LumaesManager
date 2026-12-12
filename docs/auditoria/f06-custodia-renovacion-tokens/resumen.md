# F06 · Custodia y renovación de credenciales ficticias

12 de diciembre de 2026. Se amplió F05 sobre el checkpoint local 9557e09b597b6fd5483e67db65754cfa0433718f. Se incorporaron persistencia cifrada AES-256-GCM, gestión de versiones de claves, renovación automática, reserva durable en PostgreSQL, auditoría y operaciones administrativas de resumen y baja. Todo el flujo exige el laboratorio de testing. Una conexión CONNECTED sigue teniendo capacidad comercial deshabilitada.

Pasaron 190 pruebas, 79 escenarios, Chromium, siete migraciones desde cero y la actualización de seis a siete. El proveedor recibió 100 solicitudes en 100 ciclos concurrentes. Los fallos inciertos suspenden la versión. Se probaron la pérdida de respuesta y la terminación de procesos por separado.

Consultar [resultados](resultados-pruebas.md), [inventario](cambios-implementados.md), [arquitectura y fuentes](arquitectura-custodia.md), [recuperación](concurrencia-recuperacion.md) y [bloqueos](pendientes.md). La aprobación comercial y la infraestructura futura no están verificadas. No se modificaron los checkpoints ni el entorno habitual.
