# Renovación

Operations.start('renew') revisa cada 30 segundos una instancia de Market expresamente otorgada. Es un planificador separado del barrido FixtureConnection histórico. No descubre vendedores mediante avisos. Solo un intento activo por instancia y reserva SQL por versión. Dos revisores concurrentes hicieron un único canje en el ensayo TLS. La revisión se anticipa el menor entre 120 segundos y 10 % de la vigencia. La conexión se cifra con AES-256-GCM y datos asociados de F08.

Presupuesto por solicitud definido en [transporte](transporte-https.md). No se repite automáticamente un POST, incluso con cuota, timeout o respuesta ambigua. Ante resultado incierto se bloquea la reutilización y se requiere revisión. Un intento abandonado se detecta en el siguiente barrido después de 30 segundos. El canje se publica solo con versión, intento y generación vigentes. La caída de la respuesta tras consumir la credencial dejó UNCERTAIN sin segundo envío.

La supervisión de producción, SLA, tasa por aplicación y coordinación del gestor externo permanecen pendientes. No se inició renew comercial.
