# Productos v11 · contrato disponible

No se implementaron pantallas. Mantener Productos del Laboratorio separado. Para consultar el catálogo de contrato usar POST /api/admin/catalog, JSON, propietario autenticado, mismo origen y ambiente privado. Usar los [estados HTTP y permisos](contratos-administrativos.md). No inicializar datos como consecuencia de abrir una pantalla.

```json
{"op":"list"}
```

Agrupar products por item. La base tiene variation vacía. Cada entrada proporciona id, nombre local name, sku, fechas, version de producto, state y resolved. state distingue active, inactive, inherited, unconfigured y conflict. La expresión resolved corresponde a una línea de una unidad. Una publicación base con variantes puede requerir la selección de variante aunque tenga regla predeterminada. pending enumera variantes desconocidas y conflicts las ambiguas. history contiene las revisiones con actor, motivo, vigencia y current. Filtrar en cliente, sin prometer paginación remota.

```json
{"op":"preview","item":"MLM101","variation":"1","sku":"BAMBU-1","quantity":"20"}
```

Respuesta parcial esperada con el catálogo inicial.

```json
{"source":"contract","commercial":false,"automationAllowed":false,"line":{"classification":"engraving","reason":"variant","version":1,"quantity":"20","review":false}}
```

Ejemplo de alta de una regla sobre una variante existente sin configurar. Sustituir el id ilustrativo por el id de la variante devuelta por list.

```json
{"op":"revise","request":"00000000-0000-4000-8000-000000000001","product":"00000000-0000-4000-8000-000000000002","expected":0,"kind":"engraving","active":true,"design":"name","additional":true,"reason":"Configuración sintética"}
```

Para modificar o desactivar enviar la versión vigente de la regla en expected y una nueva clave por intención. Reintentar la misma intención sólo con la misma clave. Ante 409 recargar historial, conservar el cambio propuesto localmente y pedir revisión. Ante 401 solicitar sesión, ante 403 cerrar edición, ante 404 no revelar otros ámbitos y ante 503 mantener estado desconocido. Sin edición de publicaciones remotas ni acciones de mensajería.
