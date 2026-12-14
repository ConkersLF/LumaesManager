# F11.5 · handoff ui v12 plantillas

## UI v12 · Plantillas

LocalTemplates entrega rows con la última revisión por serie, head global y current (UUID activo o null). LocalTemplate distingue series estable de id por versión. templateDetail devuelve row, history, head y current. Registrar created y actor de cada revisión para mostrar última modificación. Editar siempre desde la última versión. Para recuperar contenido antiguo copiarlo en una revisión nueva. Las escrituras responden id, head y affected (borradores vigentes alcanzados por invalidación).

```json
{"op":"templateList","page":1}
{"op":"templateDetail","id":"00000000-0000-4000-8000-000000000001"}
{"op":"templateCreate","expected":0,"name":"Grabado","body":"Comparte el texto de {productos}.","ceiling":320,"reason":"Alta local"}
{"op":"templateRevise","expected":1,"id":"00000000-0000-4000-8000-000000000001","name":"Grabado","body":"Indica los nombres de {productos}.","ceiling":320,"reason":"Claridad"}
{"op":"templateActivate","expected":2,"id":"00000000-0000-4000-8000-000000000002","reason":"Revisión aprobada"}
{"op":"templateDeactivate","expected":3,"id":"00000000-0000-4000-8000-000000000003","reason":"Pausa"}
{"op":"templatePreview","id":"00000000-0000-4000-8000-000000000002","lines":[{"product":"00000000-0000-4000-8000-000000000004","quantity":"20"}]}
```

expected siempre es head de la consulta vigente. Crear y revisar deja la nueva versión inactiva. Editar la activa la desactiva. Al activar una versión se sustituye la selección anterior para engraving. Mostrar historial, inactiva, conflicto 409 y borradores afectados. Única variable obligatoria {productos}, exactamente una vez con texto literal. LocalPreview devuelve text y length anulables, limit, variables, instructions, warnings y errors. La previsualización requiere versión persistida. Sin editor comercial, envío ni acciones de reactivación de servicios.

## Contrato de red y permisos

POST /api/admin/catalog con JSON de hasta 4096 bytes, mediante el BFF del mismo origen. Usar sesión F04 vigente de propietario del negocio en el perfil de testing privado. El servidor determina vendedor, conexión y generación. No enviar credenciales ni identidades en el JSON. El proxy de entrada local gestiona origen y host internos. La respuesta satisfactoria conserva source=contract, commercial=false y automationAllowed=false.

200 éxito, 400 parámetros inválidos, 401 sesión ausente o revocada, 403 origen, perfil o permiso rechazado, 404 referencia inaccesible, 409 conflicto de versión, 413 tamaño y 503 indisponibilidad. Ante conflicto volver a consultar y pedir revisión al operador. Ante indisponibilidad conservar el estado desconocido. No intentar escrituras automáticas.

Tipos de @lumaes/contracts en packages/contracts/src/index.ts. Usar LocalCatalogCommand y LocalCatalogError. Identificadores externos y cantidades decimales son cadenas. Fechas ISO UTC. UUID para referencias internas. page y size son enteros opcionales desde 1, por defecto 1 y 20, tamaño máximo 50. La paginación por desplazamiento puede cambiar entre consultas. Ejemplos de petición con identificadores ilustrativos. Sustituirlos por los obtenidos del servidor.
