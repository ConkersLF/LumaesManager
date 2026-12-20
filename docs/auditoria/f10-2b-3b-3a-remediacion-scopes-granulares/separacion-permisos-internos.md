# F10.2B.3B.3A · Separación de controles

oauth.cjs aplica la política de respuesta. egress.cjs refuerza la vinculación para el mediador con enforceWindowDb. classifyAndValidate mantiene las únicas rutas válidas, POST /oauth/token con authorization_code y GET /users/me. Ningún campo de permiso construye una URL, operación, modo o presupuesto. El mapa local almacena una huella temporal del token de acceso por ventana y se consume una vez. guard_v3.sql serializa las reservas y verifica instalación, generación, vendedor, vigencia, STOP y límites 1/1.

Se revisaron common.cjs, server.cjs, admin.cjs, operator.py, schema.sql, controles PowerShell, comercial-trial y apps/api/src/market/connection.ts. El cliente TypeScript separado tiene política propia y no consume estos rechazos. Los mecanismos de respaldo, rotación y verificación de held no promueven un scope rechazado. No se incorporó lector de renovación, agente ni modificación de market_disabled.

El consumo confirmado mantiene component='egress_mediator' AND http_status IS NOT NULL. oauth y oauth_internal son observaciones internas. egress_blocked identifica rechazo previo y egress_uncertain indica resultado sin confirmar. Ante fallback conciliar operación, correlación e intento. Una reserva no acredita transmisión y una fila ausente tampoco descarta transmisión.
