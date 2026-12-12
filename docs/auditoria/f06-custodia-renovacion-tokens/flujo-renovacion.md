# Flujo de renovación

El servicio renew barre PostgreSQL cada cinco segundos después de completar el ciclo anterior. Recupera intentos abandonados y consulta únicamente conexiones CONNECTED con reviewAt vencido. No usa BullMQ para credenciales. Si se incorpora después, transportar solo ID y versión y delegar siempre en la misma reserva durable.

El vencimiento se calcula desde obtainedAt y expires_in. El margen es el mínimo entre VAULT_MARGIN_SECONDS (1 a 600, por defecto 120) y 10 % de la vida útil. Con el grant de una hora la revisión ocurre a los 58 minutos. Reiniciar solo vuelve a consultar el calendario.

1. Reservar la versión y registrar refresh_started en una transacción.
2. Autenticar los sobres, comprobar propiedad del intento y validar nuevamente el ambiente. POST de formulario a http://oauthfake:8080/oauth/token con grant_type refresh_token, client_id, client_secret y refresh_token. Destino fijo, sin redirecciones y con timeout de 1500 ms.
3. Comprobar forma y tamaño del JSON, identidad del vendedor, tipo bearer, read, vencimiento válido y sustitución de ambos valores. Calcular fechas y cifrar con la versión siguiente.
4. Confirmar par, fechas, versión, estado y evento de éxito por comparación de intento. El proveedor ficticio mantiene en memoria únicamente huellas de refresh válidos, los consume antes de emitir otro y contabiliza solicitudes en /stats. Su vigencia sintética de 24 horas no representa el plazo comercial.

No se repite el POST en ningún error. Una nueva pasada solo podrá tomar versiones conectadas y vencidas. Si el proveedor ficticio pierde memoria al reiniciar, habrá que autorizar de nuevo cuando rechace el grant.
