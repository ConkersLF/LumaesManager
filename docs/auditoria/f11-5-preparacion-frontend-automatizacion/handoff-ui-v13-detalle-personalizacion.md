# F11.5 · handoff ui v13 detalle personalizacion

## UI v13 · Detalle de personalización

LocalOrderHistory usa sale como identificador externo de venta, pack opcional nulo y requests paginadas por evaluación. Cada request contiene evaluation con líneas, clasificación, versión de regla, cantidades y resumen, records de decisiones y sends. Enlazar sends.decision con records.id, records.template con templateDetail y sends.row.id con sendHistory. La versión de plantilla del intento no es la versión del borrador. Nunca inferir conversaciones ni vincular por fecha.

```json
{"op":"orderPersonalization","sale":"9007199254740993123","page":1,"size":10}
{"op":"decisionCurrent","request":"00000000-0000-4000-8000-000000000001"}
{"op":"sendHistory","id":"00000000-0000-4000-8000-000000000002"}
```

Mostrar venta sin evaluación (total cero), paquete compartido, decisiones históricas, texto vigente, pago pendiente, bloqueo o incertidumbre. Consultar cada estado en contrato-detalle-personalizacion. LocalDecision.draft nulo cuando venció o se invalidó. LocalSendHistory incluye history con state, at y reason. La lectura es pasiva. No invocar evaluate o decide para rellenar huecos. No hay bandeja de respuestas, edición de instrucciones ni envío manual.

## Contrato de red y permisos

POST /api/admin/catalog con JSON de hasta 4096 bytes, mediante el BFF del mismo origen. Usar sesión F04 vigente de propietario del negocio en el perfil de testing privado. El servidor determina vendedor, conexión y generación. No enviar credenciales ni identidades en el JSON. El proxy de entrada local gestiona origen y host internos. La respuesta satisfactoria conserva source=contract, commercial=false y automationAllowed=false.

200 éxito, 400 parámetros inválidos, 401 sesión ausente o revocada, 403 origen, perfil o permiso rechazado, 404 referencia inaccesible, 409 conflicto de versión, 413 tamaño y 503 indisponibilidad. Ante conflicto volver a consultar y pedir revisión al operador. Ante indisponibilidad conservar el estado desconocido. No intentar escrituras automáticas.

Tipos de @lumaes/contracts en packages/contracts/src/index.ts. Usar LocalCatalogCommand y LocalCatalogError. Identificadores externos y cantidades decimales son cadenas. Fechas ISO UTC. UUID para referencias internas. page y size son enteros opcionales desde 1, por defecto 1 y 20, tamaño máximo 50. La paginación por desplazamiento puede cambiar entre consultas. Ejemplos de petición con identificadores ilustrativos. Sustituirlos por los obtenidos del servidor.
