# F13.2 · escenarios operativos

|Caso|Método y evidencia|
|---|---|
A–C, F|Proveedor sintético por HTTPS. Pagada, pendiente y cancelación. En 730008 hubo dos revisiones, cantidad final 2 y una lectura antigua que conservó la cancelación.|
D, G|100 carreras reales entre consumidores, 200 entregas, una confirmación por venta.|
E, W|Reinyección en Redis de un trabajo histórico y otro con identidad ajena. INVALID registrado y sin recibos de consumo duplicados.|
H–J|Agente sin navegador y web detenida, después del cierre de sesión. Equivale a ausencia de sesión. No se cronometró una caducidad de navegador independiente.|
K–M|Paradas reales de Redis y PostgreSQL. La obligación 760006 sobrevivió al fallo de despacho. Se observó UNAVAILABLE y recuperación posterior.|
N, O, AE|Interrupciones de proceso en lectura y tras confirmar. 760004 requirió segundo intento y 760005 permaneció finalizado.|
P, Q|503 inducido por el proveedor y espera de vencimiento real de la reserva. 760002 terminó al segundo intento.|
R|Control de instancia por reserva, pruebas de contrato y repetición de trabajo antiguo. No se mantuvieron dos hosts con relojes divergentes.|
S|Revocación tras despacho y durante lectura demorada. 760003 y 760010 terminaron con nueva autorización. La última lectura bloqueada devolvió REVOKED.|
T|Concesión de un minuto, denegación EXPIRED y revocación explícita. La cola estaba drenada al vencer.|
U, V|Sustitución temporal de generación en la base privada y archivo STOP. El mediador registró STALE y STOP.|
X–Z|Reanudación entre procesos y página defectuosa simulada. La primera sincronización encontró las 12 ventas sin aviso. Reconciliación volvió a recorrerlas sin duplicación. Queda por aislar el descubrimiento inicial exclusivo por reconciliación.|
AA|Simulación de respuesta descartada y repetición compatible. Recuperación de recibo y rechazo al cambiar argumentos.|
AB–AD|Contratos cerrados y pruebas negativas de autoridad, administración, envío y comercio. Sin tráfico real.|
AF|Instalación limpia, actualización poblada, repetición y deriva inducida rechazada con reversión transaccional.|

Los casos agrupados describen alcance y límites. No representan 32 pruebas automáticas independientes.

