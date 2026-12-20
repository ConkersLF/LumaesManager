# F10.2B.3B.2A · Cómo conciliar api_audit

createMediator se usa dos veces. La instancia del coordinador hace la solicitud interna por mTLS. El proceso egress es el único que puede observar una respuesta del proveedor. La fuente de consumo confirmado es component='egress_mediator' con http_status no nulo, incluso 4xx, 5xx o respuesta rechazada después de recibir cabeceras. Se preservan correlación, operación e intento. No usar count(*) general ni DISTINCT por correlación. Una misma correlación puede comprender dos operaciones.

|Componente|Contabilidad|
|---|---|
|oauth histórico y oauth_internal actual|Observación interna, incluido fallo de transporte al mediador. Cero consumo adicional|
|egress_blocked|Bloqueo antes del envío o resolución privada denegada|
|egress_uncertain|Transporte iniciado sin respuesta acreditada. Revisar como posible consumo|
|egress_mediator sin estado histórico|Clasificar manualmente según motivo y evidencia disponible|
|api_audit_fallback|Fallo de persistencia. Conciliar con SQL por correlación, operación e intento sin sumar dos veces|

~~~sql
SELECT component,operation,method,http_status,block_reason,attempt,
       count(*) AS eventos,
       count(*) FILTER (WHERE component='egress_mediator'
                         AND http_status IS NOT NULL) AS respuestas_externas
FROM public.api_audit
GROUP BY component,operation,method,http_status,block_reason,attempt
ORDER BY component,operation;
~~~

Conservar ambas filas originales. El primer consumo confirmado es uno. Para una ventana nueva tomar antes el máximo id y comparar solo filas posteriores junto con hora, última ventana y correlaciones locales. Concurrencia ajena o discrepancias obligan a detenerse. El contador transaccional en consume_egress_call reserva antes de enviar. PostgreSQL y el proveedor no forman una transacción distribuida. Una reserva no prueba transmisión y la ausencia de fila no prueba ausencia de envío. La clasificación presupone componentes confiables y no es una atestación criptográfica.
