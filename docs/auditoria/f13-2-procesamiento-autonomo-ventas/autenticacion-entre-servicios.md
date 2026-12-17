# F13.2 · autenticacion entre servicios

El canal solo existe en /ipc/mediator.sock dentro del volumen privado. Sin listener TCP para la identidad operativa. El agente firma los bytes JSON de principal, instancia, fase, identificador de solicitud, trabajo, huella de ámbito, versión y vencimiento. Se verifica la firma Ed25519 contra el verificador de PostgreSQL. El identificador del contenedor no concede confianza.

Cuerpo de hasta 1024 bytes, sobre de hasta 2048, 40 solicitudes por ventana de un segundo en el mediador, dos turnos simultáneos y conexión de duración acotada. La prueba se emite para 22 segundos y el servidor exige como máximo 30 segundos restantes. Las solicitudes de sondeo vinculan el turno a su UUID. El trabajo real se asigna dentro del mediador desde BullMQ y se comprueba en PostgreSQL. Una notificación incluye solo tema, recurso e identificador técnico.

El registro durable impide repetir efectos confirmados. Un mapa acotado por vencimiento rechaza repetir un sondeo idéntico sin efecto en el proceso actual. Tras un reinicio pueden repetirse sondeos sin recibo. Se mantienen las barreras SQL de reserva y efecto. La firma proporciona autenticidad e integridad, no cifrado del canal. No montar IPC fuera del dominio privado.

