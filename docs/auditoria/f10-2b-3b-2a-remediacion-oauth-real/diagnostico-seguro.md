# F10.2B.3B.2A · Diagnóstico saneado

flows.reason y auth_windows.close_reason distinguen scope_omitted, scope_empty, scope_invalid_type, scope_invalid_format, scope_too_long, scope_unexpected y scope_missing. La ventana usa prefijo exchange_. El evento oauth_scope lleva motivo fijo y longitud limitada a 2049, o null si no hay texto. Una repetición aceptada genera scope_duplicate y queda un conjunto canónico. El histórico scope_invalid se conserva.

No se registra el nombre desconocido, el JSON remoto, credenciales, códigos ni cabeceras. Los eventos no permiten recuperar el contenido exacto ni pretenden identificar automáticamente nuevos permisos. En incidente conservar únicamente clasificación, hora, operación, estado HTTP, duración, intento y recuentos. Evitar copiar trazas completas. Las escrituras de cierre pueden fallar independientemente de la grabación del flujo. Comprobar ambas.
