# F13.1 · revocacion vigencia

El orden se establece al adquirir el bloqueo transaccional. Si gana la revocación, toda nueva reserva o confirmación de esa versión falla. Si gana el efecto interno, el registro confirmado anterior se conserva. El vencimiento se evalúa mediante clock_timestamp, incluyendo una segunda comprobación tras preparar el recibo. La caducidad del permiso, la prueba firmada, el lease y la sesión humana son independientes.

Revocar actualiza fecha, actor, motivo y revisión junto al evento de auditoría. La aplicación no elimina el historial. Un cierre de sesión no revoca la concesión. La desconexión comercial afecta al ámbito y no equivale a cerrar una sesión. Ningún control SQL puede deshacer un efecto que un proveedor externo ya haya aceptado.

