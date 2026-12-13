# Antigravity v09 · Monitoreo

GET /api/admin/integration sin parámetros. Las lecturas son una instantánea persistida. No interpretar HTTP 200 como conexión comercial ni garantía de disponibilidad.

~~~json
{
  "commercial": false,
  "environment": "testing",
  "source": "contract",
  "automationAllowed": false,
  "mode": "snapshot",
  "receiver": "disabled",
  "stopped": false,
  "capabilities": [
    "orders",
    "shipments"
  ],
  "connection": {
    "status": "CONNECTED",
    "expiresAt": "2026-12-20T14:35:49.599Z",
    "reviewAt": "2026-12-20T14:33:49.599Z",
    "renewedAt": null
  },
  "services": [
    {
      "name": "renew",
      "state": "unknown"
    },
    {
      "name": "consume",
      "state": "unknown"
    },
    {
      "name": "dispatch",
      "state": "unknown"
    },
    {
      "name": "sync",
      "state": "unknown"
    },
    {
      "name": "reconcile",
      "state": "unknown"
    },
    {
      "name": "missed",
      "state": "unknown"
    }
  ],
  "alerts": [
    "gap"
  ],
  "summary": {
    "groups": [
      {
        "status": "DONE",
        "error": null,
        "_count": 55
      }
    ],
    "incomplete": 1,
    "review": 36,
    "orders": 54,
    "logisticsReview": 0,
    "duplicates": 0,
    "oldestMs": null,
    "cursors": [
      {
        "mode": "initial",
        "topic": "orders_v2",
        "updated": "2026-12-13T14:35:50.654Z",
        "complete": true,
        "gap": false,
        "error": null
      },
      {
        "mode": "missed",
        "topic": "orders_v2",
        "updated": "2026-12-13T14:35:50.662Z",
        "complete": true,
        "gap": true,
        "error": null
      }
    ],
    "automationAllowed": false
  }
}
~~~

- connection admite null y estados CONNECTED, REFRESHING, UNCERTAIN, REAUTHORIZE, DISCONNECTED y REVOKED. expiresAt marca vencimiento y reviewAt la revisión. renewedAt puede ser null. Una respuesta incierta exige revisión, sin reintento manual.
- stopped señala el corte local. En diagnóstico reducido summary es null y capabilities queda vacío. Una generación incorrecta puede devolver 503. receiver disabled no recibe tráfico. Las capacidades orders y shipments son solo de consulta sobre proyecciones.
- services describe los seis nombres. stopped significa corte activo y unknown ausencia de evidencia actual. No hay señal disponible que permita etiquetarlos como activos. Una página completa sin error refleja éxito histórico de esa página. error en cursor refleja un fallo histórico. No se exportan tiempos Unix de latido ni el estado en memoria de otro proceso.
- summary.groups agrupa status y error anulable con _count. PENDING espera, LEASED está reservado, DONE finalizado, FAILED fallido, STALE obsoleto y REVIEW requiere intervención. Sumar PENDING y LEASED para trabajo pendiente. duplicates cuenta reentregas separadas y oldestMs es null sin espera. orders, incomplete, review y logisticsReview son conteos globales distintos.
- cursors contiene mode, topic, updated, complete, gap y error anulable. Los modos initial, incremental, reconcile y missed solo aparecen cuando hay evidencia. Incluso con complete verdadero, gap señala cobertura no asegurada en missed_feeds. Conservarlo visible.
- alerts es una lista derivada de stop, authorization, expiry, unavailable, gap, sync_error, failed o backlog según los datos. No equivale al historial del supervisor.

401 volver al login, 403 acceso denegado, 503/504 estado desconocido. Prohibido ofrecer alta, renew, retry, dispatch, reset, desbloqueo, envío o automatización.
