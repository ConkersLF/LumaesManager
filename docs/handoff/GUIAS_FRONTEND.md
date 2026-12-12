# Guías de grabado por publicación · Entrega para Antigravity

Implementa la presentación en el frontend de D:\Desarrollo\LumaesManager. La API local del laboratorio ya construye el texto, elige las guías y registra el resultado. El frontend representa el resultado del servidor. Los PNG y las tipografías actuales son ejemplos provisionales. El propietario gestiona Git.

## Recorrido

Conserva el flujo de /laboratorio → ejecutar → abrir pedido. En /pedidos/[id] muestra el estado de contacto y la conversación. Para cada mensaje del vendedor, conserva los saltos de línea de bodyText y muestra sus guías con miniatura, nombre, texto alternativo y opción de ampliarlas. En una compra mixta, conserva los adjuntos del mensaje juntos. Si falla la carga de la vista previa, permite volver a cargarla sin repetir la solicitud al comprador.

## Contrato local

| Método | Ruta de NestJS | Respuesta |
|---|---|---|
| GET | /api/v1/lab/listing-rules | Array de reglas por publicación. Cada objeto contiene id, sku, name y variants, un mapa de variante a booleano. En publicaciones personalizadas incluye template, fonts y guide. guide puede ser null. |
| GET | /api/v1/lab/guides/:id | Bytes PNG y Content-Type image/png. Devuelve 404 para un identificador desconocido o archivo ausente. El identificador se pasa sin extensión. |
| POST | /api/v1/lab/runs | El BFF existente /api/lab/runs recibe {"scenarioId":"guias-mixtas"}. Devuelve la corrida con orderId si se obtuvo un pedido. |
| GET | /api/v1/lab/orders/:id | Detalle directo en NestJS. El BFF existente /api/lab/orders/:id devuelve el detalle en data. |

Añade al BFF de Next los GET de reglas y guías que necesite la interfaz. Desde el servidor web usa la misma base interna que los demás lectores (http://api:3001 en Compose). Para imágenes, construye una ruta propia desde el id, codifica el segmento y retransmite status, Content-Type y bytes. guidePath es una ruta relativa de NestJS. Evita exponer claves o pedir una URL arbitraria al navegador.

Ejemplo parcial de un mensaje en conversation.messages:

```json
{
  "sender": "seller",
  "deliveryResult": "accepted",
  "attachments": [
    {
      "id": "sim-listing-1-v1",
      "filename": "sim-listing-1-v1.png",
      "mimeType": "image/png",
      "guidePath": "/api/v1/lab/guides/sim-listing-1-v1"
    }
  ]
}
```

Usa contactNote para el texto de estado y contactStatus para distinguir accepted, standard, unpaid, restricted, uncertain, rejected, prior, review y guide_missing. Pedidos históricos pueden carecer de ambos campos. Un adjunto antiguo o enviado por el comprador puede carecer de guidePath; conserva su representación existente. En guía ausente o rechazada, instructionStatus es needs_review. Una entrega incierta requiere revisión aunque aparezca en el historial.

## Alcance de configuración

Las plantillas editables, las opciones cerradas de tipografía y las variantes están en infrastructure/mock-mercadolibre/listing-guides.json. Los PNG están en infrastructure/mock-mercadolibre/guides/. La plantilla admite {units}, {names} y {pieces}. Para cambiar ejemplos, mantener coherencia entre los nombres o números en la imagen y fonts. El backend admite altas persistentes de publicaciones y PNG. El formulario puede integrarse siguiendo [el contrato de alta](ALTA_REGLAS.md). Los envíos salen únicamente a WireMock.

## Aceptación visual

| Escenario | Resultado esperado |
|---|---|
| auto-mixto | Dos lapiceros personalizados y un artículo estándar. Un solo mensaje, una guía de lapiceros y dos espacios para texto y tipografía. El aviso llega dos veces. |
| guias-mixtas | Lapiceros y USB con grabado y un lapicero sin grabado. Un mensaje con dos bloques de instrucciones y dos guías distintas. |
| C | Lote de destapadores. Guía de destapador e instrucciones para el diseño compartido. |
| sin-grabado | Mismo anuncio de lapicero, variante sin grabado. Cero mensajes y cero imágenes. |
| guia-ausente / guia-rechazada | Revisión en el pedido, sin mensaje del vendedor que remita a una guía ausente. |
| accepted-lost | Entrega incierta. Conservar la advertencia y evitar la repetición automática. |

Para iniciar el laboratorio local, ejecutar node scripts/simulator.mjs start en la raíz. La web se sirve en http://localhost:3000. Revisar detalle en escritorio y móvil, imágenes ampliables, pedidos históricos y comportamiento en error.
