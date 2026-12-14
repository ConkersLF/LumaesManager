# F11.5 · handoff ui v14 monitoreo automatizaciones

## UI v14 · Monitoreo

Usar LocalMonitoring y LocalSendHistory. sendPage admite filtros combinados opcionales state, sale, request, id de intención, reason (error o motivo de decisión exacto), from inclusivo y to exclusivo sobre creación. Fechas UTC con milisegundos. rows ordenadas por creación e id descendentes. groups y total se refieren al conjunto filtrado completo. Un estado ausente en groups cuenta cero tras respuesta válida.

```json
{"op":"sendPage","state":"UNCERTAIN","page":1,"size":20}
{"op":"sendPage","from":"2026-01-01T00:00:00.000Z","to":"2027-01-01T00:00:00.000Z"}
{"op":"decisionReview","reason":"previous_contact","page":1,"size":10}
{"op":"sendSummary"}
{"op":"sendHistory","id":"00000000-0000-4000-8000-000000000001"}
```

pending incluye PREPARED, QUEUED, RESERVED, VALIDATING y SENDING. oldestMs nulo sin pendientes. last es la intención actualizada más recientemente y latest el último error observado en filas actuales. duplicates suma repeticiones detectadas y no demuestra transmisiones duplicadas. Mostrar pendiente, confirmación ficticia, rechazo, bloqueo, incertidumbre y vacío. Consultar decisionReview para revisiones sin intención, vigentes. Sin parámetros conserva hasta 50 registros. Con page o size entrega total y records. consumer e interlock siguen unknown. En F13 podrán complementarse con latidos durables, vigencia, autoridad del corte y alertas. No ofrecer reenvío o reactivación.

## Contrato de red y permisos

POST /api/admin/catalog con JSON de hasta 4096 bytes, mediante el BFF del mismo origen. Usar sesión F04 vigente de propietario del negocio en el perfil de testing privado. El servidor determina vendedor, conexión y generación. No enviar credenciales ni identidades en el JSON. El proxy de entrada local gestiona origen y host internos. La respuesta satisfactoria conserva source=contract, commercial=false y automationAllowed=false.

200 éxito, 400 parámetros inválidos, 401 sesión ausente o revocada, 403 origen, perfil o permiso rechazado, 404 referencia inaccesible, 409 conflicto de versión, 413 tamaño y 503 indisponibilidad. Ante conflicto volver a consultar y pedir revisión al operador. Ante indisponibilidad conservar el estado desconocido. No intentar escrituras automáticas.

Tipos de @lumaes/contracts en packages/contracts/src/index.ts. Usar LocalCatalogCommand y LocalCatalogError. Identificadores externos y cantidades decimales son cadenas. Fechas ISO UTC. UUID para referencias internas. page y size son enteros opcionales desde 1, por defecto 1 y 20, tamaño máximo 50. La paginación por desplazamiento puede cambiar entre consultas. Ejemplos de petición con identificadores ilustrativos. Sustituirlos por los obtenidos del servidor.
