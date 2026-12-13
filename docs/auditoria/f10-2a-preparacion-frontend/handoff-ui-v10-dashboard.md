# Antigravity v10 · Inicio

GET /api/admin/dashboard. Sin filtros incluye todo el ámbito autorizado. from y to opcionales delimitan observed en UTC, inicio inclusivo y fin exclusivo. Convertir límites locales a UTC con zona America/Mexico_City para días de negocio y mostrar el período. Ejemplo de intervalo desde 2026-12-13T06:00:00.000Z hasta 2026-12-14T06:00:00.000Z. No equivale a fecha de compra.

Ejemplo sin filtros obtenido por HTTPS

~~~json
{
  "commercial": false,
  "environment": "testing",
  "source": "contract",
  "automationAllowed": false,
  "orders": 54,
  "paid": 18,
  "pendingPayment": 18,
  "cancelled": 18,
  "incomplete": 1,
  "review": 36,
  "units": "144",
  "lastSync": "2026-12-13T14:35:50.633Z"
}
~~~

|Indicador|Definición sobre todas las filas filtradas|
|---|---|
|orders|Número de SalesOrder|
|paid|Órdenes con status paid|
|pendingPayment|Órdenes payment_required o payment_in_process|
|cancelled|Órdenes cancelled|
|review|reconcile verdadero|
|incomplete|quality distinta de valid, incluida unknown|
|units|Suma textual de quantity de líneas activas incluidas las canceladas. Cero textual sin órdenes y null si alguna no tiene líneas|
|lastSync|Máximo synced de las órdenes, null sin registros|

Los conteos se solapan y hay estados adicionales. No calcular pendientes por resta ni sumar filas de una sola página. Las unidades son registradas, sin descontar devoluciones. No expresan piezas fabricadas ni ventas netas.

GET /api/admin/integration proporciona estado general, alertas y grupos pendientes globales, sin filtro temporal. Etiquetarlos por separado. summary null indica ausencia de lectura autorizada. Con 401 renovar sesión, 403 denegar y 503/504 mostrar indisponibilidad. No presentar facturación, utilidad, grabados, mensajes ni tendencias sin fuente. No crear acciones de escritura.
