# F10.2B.3B.1 · Respuesta ante errores en 3B.2

Suspenda la interacción. Nunca recargue el callback, repita el código o automatice reintentos. Si se intentó abrir, incluso con error parcial, conserve de inmediato la evidencia saneada del [paso 14](procedimiento-autorizacion-real.md) antes de CloseAuthWindow. Ejecute cierre y VerifyClosed del paso 13, preserve cualquier nuevo registro antes de EgressDown y contraste los pasos 12 y 16. Si falla el cierre, aísle la salida con EgressDown tras capturar evidencia, no declare cierre y escale. EmergencyStop es destructivo y queda fuera del cierre ordinario.

|Situación|Respuesta específica|
|---|---|
|Client Secret incorrecto|Detener ante fallo local o invalid_client. Verificar aplicación y vigencia privadamente. Si ya quedó instalado, solicitar corrección controlada sin sobrescribir archivos ni repetir Provision.|
|Vendedor incorrecto|Antes de abrir, aplicar el bloqueo de validacion-seller-id.md. Tras identity_mismatch, revocar en la cuenta que consintió.|
|Scope anómalo o falta refresh|Revisar permisos de la aplicación y motivos scope_missing, scope_invalid, scope_unexpected o refresh_token_missing. No ampliar la lista permitida.|
|Ventana expirada|Descartar el intento y comprobar consumo. La expiración no sustituye al cierre operativo.|
|Callback inválido o denegado|Comprobar dominio de retorno, sesión original y caducidad. No manipular state ni reenviar la URL.|
|Canje incierto|Tratar timeout, desconexión o uncertain como posible emisión. Conciliar held, contadores, auditoría y fallback.|
|HTTP de Mercado Libre|Anotar operación, hora y estado. Ante 4xx revisar configuración, ante 429 o 5xx suspender. No repetir siquiera GET en esa ventana.|
|PostgreSQL|Ante audit_db_unavailable o cierre fallido, preservar fallback, comprobar salud y almacenamiento. Recuperación separada antes de reconciliar y confirmar PREPARACION.|
|Custodia|Si falla cifrado, held, descifrado o Verify, preservar volúmenes y respaldo. Bloquear operación hasta acreditar recuperación.|
|Imagen|Ante huella distinta o recreación parcial, detener despliegue y revisar referencia y pruebas. Una compilación nueva exige validación propia.|

Si pudo emitirse una autorización sin custodia utilizable, el propietario debe entrar en Mercado Libre con la cuenta que otorgó permiso, ir a Mi cuenta → Seguridad → Aplicaciones conectadas, revocar Lumaes Manager y confirmar que ya no tiene acceso. La revocación local no sustituye esta acción. Si no se puede verificar, mantener bloqueo. Solo tras resolver causa, reconciliar estado y recibir nueva autorización se admite otra ventana con código nuevo.
