# F11.5.1 · handoff f12

Propuesta pendiente de autorización. Reutilizar SalesNotice y SalesOrder para identificar la compra, SalesLine y CatalogEvaluation para cantidades, DecisionRecord para la solicitud y SendIntent con SendAudit para el contacto. SendKey protege la emisión y no sustituye el identificador de un mensaje entrante.

1. F12.1. Recepción autorizada, deduplicación por cuenta y mensaje, lectura con mark_as_read=false y correlación de vendedor, conexión, generación, orden, paquete, conversación y solicitud. Crear referencias de respuesta y procedencia con acceso mínimo. Si hay ambigüedad, revisión humana.
2. F12.2. Modelar una instrucción versionada por línea, tipo (nombre, texto, frase, fecha, logotipo o diseño), referencia protegida al arte y asignaciones por pieza o grupo. Validar archivos y permisos por separado. Restringir visibilidad y retención. No registrar textos privados en logs.
3. F12.3. Calcular piezas cubiertas por asignaciones únicas y pendientes por diferencia. Para 20 lapiceros exigir 20 nombres si son individuales, un texto confirmado para 20 si es compartido o grupos disjuntos, por ejemplo 8+7+5. Para 30 destapadores verificar nombre y fecha de cada unidad. Separar productos y variantes en compras mixtas.
4. F12.4. Distinguir recibido, incompleto, en revisión, verificado y listo para preparar. Una corrección crea revisión nueva con actor, fecha, procedencia y motivo, invalida la aprobación anterior y exige revisión si ya empezó producción.

Aceptar únicamente cobertura completa sin solapamiento ni exceso, diseño validado, compra vigente y aprobación autorizada. Ensayar respuestas parciales, reentregas, correcciones concurrentes y cancelaciones. Recibir una respuesta no completa la personalización.
