# Antigravity v08 · Detalle

GET /api/admin/sales/{external}. Sin parámetros. El identificador es texto de 1 a 30 cifras. Tomarlo del listado, sin convertir a número. El objeto order incluye la fila de v07 y añade lines activas y logistics. El ejemplo corresponde a GET /api/admin/sales/9007199254740993123.

~~~json
{
  "commercial": false,
  "environment": "testing",
  "source": "contract",
  "automationAllowed": false,
  "order": {
    "external": "9007199254740993123",
    "status": "paid",
    "pack": "801",
    "shipment": "91",
    "currency": "MXN",
    "total": "299.94",
    "paid": null,
    "payments": [
      {
        "id": "701",
        "order": "9007199254740993123",
        "status": {
          "raw": "approved",
          "known": true
        },
        "amount": "299.94",
        "paid": null,
        "currency": null,
        "approved": null
      }
    ],
    "cancellation": null,
    "quality": "valid",
    "reconcile": true,
    "reasons": [
      "rule"
    ],
    "synced": "2026-12-13T14:35:49.655Z",
    "observed": "2026-12-13T14:35:49.649Z",
    "updated": "2026-12-01T00:00:00.000Z",
    "automationAllowed": false,
    "lineCount": 3,
    "units": "6",
    "lines": [
      {
        "item": "MLM101",
        "variation": "7",
        "sku": "BAMBU-7",
        "quantity": "2",
        "price": "49.99",
        "currency": "MXN",
        "classification": "unknown",
        "quality": "review"
      },
      {
        "item": "MLM101",
        "variation": "1",
        "sku": "BAMBU-1",
        "quantity": "2",
        "price": "49.99",
        "currency": "MXN",
        "classification": "engraving",
        "quality": "valid"
      },
      {
        "item": "MLM102",
        "variation": "2",
        "sku": "ALUMINIO-2",
        "quantity": "2",
        "price": "49.99",
        "currency": "MXN",
        "classification": "engraving",
        "quality": "valid"
      }
    ],
    "logistics": {
      "external": "91",
      "status": "shipped",
      "substatus": null,
      "mode": "me2",
      "logisticType": null,
      "updated": "2026-12-12T00:00:00.000Z",
      "observed": "2026-12-13T14:35:50.647Z",
      "reconcile": false
    }
  }
}
~~~

- observed es la observación local, updated la actualización de origen si existe y synced la sincronización. No sustituir la compra por esas marcas.
- lines contiene item, variation y sku anulables para estos últimos dos, quantity decimal textual, price y currency anulables, classification y quality. Clasificaciones standard, engraving, unknown y ambiguous. La cantidad no identifica piezas personalizadas. No hay nombre comercial persistido.
- payments contiene id, order, status.raw y status.known, amount, paid, currency y approved. Los últimos cuatro pueden ser null. No deducir liquidación desde paid de la orden. cancellation es null o tiene group y code anulables.
- pack puede agrupar varias órdenes. shipment es una referencia. logistics puede ser null aun con referencia si falta la proyección. Si existe ofrece external, status, substatus, mode, logisticType, updated, observed y reconcile. Subestado, modalidad, tipo y actualización pueden faltar. No inferir fecha de entrega ni conversación.
- quality, reasons y reconcile describen integridad y revisión. Un estado desconocido se muestra sin normalizarlo a aprobado. Si falta un vínculo, explicitar que no está disponible.

401 requiere sesión, 403 deniega, 404 indica ausencia en el ámbito autorizado y 503/504 impiden mostrar datos actuales. Sin edición, direcciones, datos del comprador, grabados, mensajes ni acciones comerciales.
