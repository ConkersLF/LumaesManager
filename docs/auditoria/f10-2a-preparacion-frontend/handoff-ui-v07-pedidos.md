# Antigravity v07 · Bandeja de pedidos

GET /api/admin/sales. Sesión administrativa del mismo origen. Mostrar «Contrato de prueba». El Laboratorio sigue siendo una fuente independiente.

|Parámetro opcional|Semántica|
|---|---|
|limit|1–50, predeterminado 20|
|offset|0–10000, predeterminado 0|
|external|Orden exacta, de 1 a 30 cifras como texto|
|status|Estado comercial original exacto|
|payment|Existe al menos un pago con ese status.raw. No implica que todos compartan estado|
|incomplete|true si quality difiere de valid, false en caso contrario|
|review|true o false según reconcile|
|from, to|observed UTC desde el límite inclusivo hasta el exclusivo. Ejemplo 2026-12-13T00:00:00.000Z|

Los filtros se combinan por AND en PostgreSQL. Sin claves repetidas. status y payment aceptan letras ASCII, números, guion, punto y guion bajo hasta 80 caracteres. Reiniciar offset al cambiar filtros. Orden por observed descendente y UUID interno ascendente. total de la raíz cuenta órdenes filtradas. Continuar si offset + rows.length es menor que total. No exceder el límite de desplazamiento, solicitar acotar el período. El resultado puede cambiar entre consultas.

Cada fila contiene external y status, pack y shipment textuales anulables, currency, total monetario y paid anulables, payments, cancellation opcional mediante null, quality, reconcile, reasons, observed, updated anulable, synced y automationAllowed false. lineCount cuenta líneas activas y units suma cantidades textuales o null si no hay líneas. No hay fecha de compra persistida. La clasificación corresponde a las líneas del detalle.

Ejemplo real de testing con ?limit=1&external=9007199254740993123

~~~json
{
  "commercial": false,
  "environment": "testing",
  "source": "contract",
  "automationAllowed": false,
  "limit": 1,
  "offset": 0,
  "total": 1,
  "rows": [
    {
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
      "units": "6"
    }
  ]
}
~~~

Distinguir carga, 200 vacío, filas incompletas, revisión y error. 400 corregir parámetros, 401 volver al login, 403 denegar, 404 ausencia, 503/504 indisponibilidad. No incluir acciones de escritura, mensajes, personalización por pieza ni búsqueda de comprador.
