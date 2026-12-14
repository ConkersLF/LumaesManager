# Diagnóstico administrativo

POST /api/admin/catalog en el BFF privado. JSON, sesión F04 de propietario, mismo origen y encabezado interno de acción aplicado por el BFF. El servidor determina negocio, vendedor, aplicación, conexión y generación por contrato. Se conservan guardas de testing, gate de frontend y anti-CSRF. No hay envío manual ni entrada para sustituir evidencia, reactivar el corte o modificar resultados.

```json
{"op":"sendSummary"}
```

Devuelve groups con cantidades por estado, rows con las 50 intenciones más recientes, oldestMs, lastActivity, latest como último error, duplicates, consumer e interlock. Los dos últimos indicadores permanecen unknown sin señal verificable. Los estados BLOCKED, STALE, REJECTED, UNCERTAIN o ACCEPTED permiten localizar incidencias. Las decisiones sin intención se consultan con decisionReview.

```json
{"op":"sendHistory","id":"00000000-0000-4000-8000-000000000001"}
```

Devuelve row con petición de catálogo, versiones, estado, intento, recibo ficticio, fechas, error y duplicados de esa intención. history contiene marcas de tiempo, estado y motivo. No devuelve claves de reserva, conversaciones, credenciales ni destinatarios. Usar request en decisionCurrent y decisionHistory para la decisión y el borrador visible. Los borradores obsoletos siguen ocultos.

200 consulta válida. 400 operación o parámetros incorrectos. 401 sesión ausente o revocada. 403 origen, rol, ambiente o generación no admitidos. 404 intención ajena o inexistente. 413 cuerpo excesivo. 503 dependencia no disponible. Sin caché. Los comandos de consulta no activan la automatización.
