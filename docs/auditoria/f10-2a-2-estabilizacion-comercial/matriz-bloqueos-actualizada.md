# Bloqueos por etapa

Sí indica barrera pendiente para esa etapa aunque la simulación haya pasado. No indica que no se necesita ese requisito para ese paso. Se supone una consulta única y supervisada en un host privado. Las etapas posteriores heredan las barreras de las anteriores.

| Requisito y evidencia | Situación anterior → resultado y dependencia | OAuth | Identidad | Ventas | Continuo | Automatización |
|---|---|---|---|---|---|---|
| OAuth entre sitios, monitor | Mismo sitio → Chromium validado, Edge opcional | No | No | No | No | No |
| Registro y callback | Dominio previsto → aprobación del proveedor, TLS e infraestructura pendientes | Sí | Sí | Sí | Sí | Sí |
| Transporte y egreso, network.test | Contrato local → destino fijado y redes privadas, faltan emisor y filtro productivos | Sí | Sí | Sí | Sí | Sí |
| Custodia, provision | Archivos de ensayo → lector por rol validado, falta operación y recuperación | Sí | Sí | Sí | Sí | Sí |
| Alta, ensayo SQL | Restricción activa → diseño revertido, falta migración aprobada | Sí | Sí | Sí | Sí | Sí |
| Capacidades, Interlock | Permisos locales → comprobaciones reforzadas, falta autorización de propietario por etapa | Sí | Sí | Sí | Sí | Sí |
| Administración, F04 | Panel privado → regresión vigente, falta validar acceso privado definitivo | Sí | Sí | Sí | Sí | Sí |
| Corte, monitor | Época local → dos procesos verificados, falta control operativo instalado | Sí | Sí | Sí | Sí | Sí |
| Identidad, Market | Vendedor ficticio → falta cotejo MLM del proveedor | No | Sí | Sí | Sí | Sí |
| Lectura, escenarios | Datos sintéticos → pendiente contraste autorizado | No | No | Sí | Sí | Sí |
| SSR, frontend-check | 200 exclusivo → 403 previo al streaming | No | No | No | No | No |
| Cobertura, sales.test | Falso positivo → límite estable, falta verificar retención y conciliación real | No | No | No | Sí | Sí |
| Renovación, vault | Competencia local → regresión correcta, falta supervisión del servicio | No | No | No | Sí | Sí |
| Recepción y supervisión, inbox | Durable privada → faltan origen, proxy, alertas y recuperación | No | No | No | Sí | Sí |
| 98 REVIEW | Históricas → sin intervención, revisar antes de recuperar ese ámbito | No | No | No | Sí | Sí |
| Mensajería, handoff | Deshabilitada → sólo planificación sintética, pendientes reglas y consentimiento | No | No | No | No | Sí |

La alta disponibilidad y coordinación entre máquinas no son requisitos para una única sesión en un solo host. Cada documento temático detalla las pruebas y limitaciones de su fila.
