# F11.5 · handoff ui v11 productos reglas

## UI v11 · Productos y reglas

Usar LocalProducts, LocalResolution y LocalRule. La operación catalogPage devuelve products, total, history y los identificadores conflicts y pending de la página. Buscar sobre todas las publicaciones, SKU y nombres con search. Filtrar con classification (engraving, standard, unknown, ambiguous) y configuration (active, inherited, inactive, conflict, unconfigured). sort acepta item, sku o name. direction admite asc o desc.

```json
{"op":"catalogPage","search":"BAMBU","page":1,"size":10,"sort":"sku","direction":"asc"}
{"op":"preview","item":"MLM101","variation":"1","quantity":"20"}
{"op":"revise","product":"00000000-0000-4000-8000-000000000001","request":"00000000-0000-4000-8000-000000000002","expected":1,"slot":1,"reason":"Ajuste de ejemplo","kind":"engraving","design":"name","active":true,"additional":true}
```

Usar resolved.rule para enlazar la regla aplicada, incluso heredada. history incluye actor, motivo, fechas, slot, versiones y current. Usar expected de la última revisión del producto y slot, cero para la primera. request nuevo por cambio y mismo UUID solo para repetir idéntica operación. Para desactivar conservar el tipo y enviar active=false. Una publicación base usa variation vacía. La vista previa de clasificación usa variation nula si falta. Mostrar conflictos de termos, posavasos sin configurar, variante heredada, espejo inactivo y SKU repetido. Instrucciones y plantilla asociada son referencias de configuración y pueden derivar en revisión manual. No sincronizar publicaciones ni reevaluar ventas al guardar.

## Contrato de red y permisos

POST /api/admin/catalog con JSON de hasta 4096 bytes, mediante el BFF del mismo origen. Usar sesión F04 vigente de propietario del negocio en el perfil de testing privado. El servidor determina vendedor, conexión y generación. No enviar credenciales ni identidades en el JSON. El proxy de entrada local gestiona origen y host internos. La respuesta satisfactoria conserva source=contract, commercial=false y automationAllowed=false.

200 éxito, 400 parámetros inválidos, 401 sesión ausente o revocada, 403 origen, perfil o permiso rechazado, 404 referencia inaccesible, 409 conflicto de versión, 413 tamaño y 503 indisponibilidad. Ante conflicto volver a consultar y pedir revisión al operador. Ante indisponibilidad conservar el estado desconocido. No intentar escrituras automáticas.

Tipos de @lumaes/contracts en packages/contracts/src/index.ts. Usar LocalCatalogCommand y LocalCatalogError. Identificadores externos y cantidades decimales son cadenas. Fechas ISO UTC. UUID para referencias internas. page y size son enteros opcionales desde 1, por defecto 1 y 20, tamaño máximo 50. La paginación por desplazamiento puede cambiar entre consultas. Ejemplos de petición con identificadores ilustrativos. Sustituirlos por los obtenidos del servidor.
