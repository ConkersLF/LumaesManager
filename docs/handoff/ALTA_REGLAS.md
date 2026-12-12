# Alta local de reglas y guías · Entrega para Antigravity

En el laboratorio, el listado GET existente combina las reglas iniciales con las nuevas reglas persistidas en PostgreSQL. Una publicación tiene una regla; la clave de variante se compara exactamente. Los identificadores son internos al piloto hasta validar su correspondencia con los anuncios reales.

## Flujo para el formulario

1. Capturar id de publicación, SKU, nombre y variantes. Cada variante tiene una clave y un booleano que activa la personalización.
2. Si alguna variante activa grabado, elegir una guía existente o subir una imagen nueva. Pedir los nombres o números de tipografía tal como figuran en la imagen y la plantilla. El operador comprueba esa correspondencia.
3. Guardar la regla, esperar el 201 y volver a consultar el listado. Ante un 409, conservar el borrador e indicar que esa publicación ya tiene una regla. El alta de una regla tampoco sobrescribe los ejemplos iniciales.

## API NestJS

Ambos POST requieren el encabezado interno x-lab-key y el ambiente de simulación. El BFF de Next expone POST /api/lab/guides y POST /api/lab/listing-rules, valida el ambiente y el origen y envía la clave desde el servidor al destino interno fijo.

- POST /api/v1/lab/guides. Cuerpo binario PNG con Content-Type image/png, hasta 512 KiB y 8 millones de píxeles. Devuelve 201 con id y guidePath. Subir los mismos bytes devuelve el mismo identificador. GET en guidePath devuelve el PNG para previsualización. La guía subida permanece disponible si se reintenta el alta de la regla.
- POST /api/v1/lab/listing-rules. Cuerpo application/json (máximo 4096 bytes). Devuelve 201 y la regla creada. Usa el id devuelto al subir el PNG en el campo guide. Para usar una guía ya existente puede seleccionarse desde el listado.
- GET /api/v1/lab/listing-rules. Mantiene el contrato de consulta anterior. Los cambios son visibles para el worker en la siguiente decisión de contacto.
- Una publicación exclusivamente estándar admite id, sku, name y variants. Ante variantes personalizadas son obligatorios guide, template y fonts. Marcadores admitidos: {units}, {names}, {pieces}. Hasta 50 variantes, 40 tipografías sin duplicar y 2000 caracteres en la plantilla, dentro del límite global de JSON.
- El API responde 400 ante reglas inválidas o guía inexistente, 403 si falta la clave y 409 si la publicación existe. Conservar los campos ante errores y retransmitir el estado HTTP y la correlación al navegador.

Ejemplo de regla usando una guía existente:

```json
{
  "id": "piloto-lapicero",
  "sku": "LAP-01",
  "name": "Lapicero piloto",
  "variants": {"con-grabado": true, "sin-grabado": false},
  "guide": "sim-listing-1-v1",
  "fonts": ["1 · Arial", "2 · Georgia"],
  "template": "Indica {names}. Elige una tipografía de la guía.\n{pieces}"
}
```

El formulario Nueva regla y las rutas BFF de escritura están integrados en /laboratorio. El alcance actual del backend es creación y lectura. El laboratorio funciona sin una cuenta de Mercado Libre.
