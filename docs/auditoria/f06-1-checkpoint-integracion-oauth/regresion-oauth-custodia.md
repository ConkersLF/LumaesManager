# OAuth, custodia y recuperación

## Retorno y autenticación

Con credenciales ficticias el BFF aceptó el inicio y el retorno. Chromium rechazó el navegador ajeno, observó la ausencia de cookie Strict en GET externo y su presencia en el POST del mismo origen. La confirmación nativa 303 pasó. Después de logout no fue posible completar. Vitest verificó el vector S256 de RFC 7636, independencia de verificadores, state caducado, incorrecto, duplicado o consumido, carrera de callbacks, otra sesión y deshabilitación. El inicio válido incluye state en url. Esta discrepancia impide etiquetar según el criterio literal de la sección 13.

## Persistencia y renovación

Los 34 casos F06 verificaron el par cifrado AES-256-GCM, alteraciones de cuerpo, tag, propósito y generación, rechazo SQL de ambiente y vendedor incompatibles, ausencia de clave y clave incorrecta. Se interrumpió un recifrado por falta de clave y se reanudó con el anillo completo. Se registraron dos operaciones key_rotated. El contrato pasó de ausencia de fila a CONNECTED tras la custodia y a DISCONNECTED tras la baja.

En 100 iteraciones se lanzaron simultáneamente dos clientes Prisma independientes por versión y se reentregó una vez la versión obsoleta. Se comprobaron 200 contendientes, 100 reentregas y un único ganador por iteración. El incremento del contador /stats del proveedor entre inicio y fin fue exactamente 100. El par cambió y la versión avanzó una unidad en cada ciclo. El contador es agregado, combinado con las aserciones por ciclo. No se afirma una garantía distribuida de exactamente una vez.

## Fallos controlados

- Pérdida después del consumo, timeout, respuesta tardía, formato inválido y fallos de proveedor no provocaron reintentos de la versión. invalid_grant no se interpretó como confirmación de revocación.
- Procesos hijos con salida deliberada 77 tras reservar y tras recibir la respuesta. El contador avanzó cero y una vez respectivamente. Al envejecer las reservas en testing, dos barridos dejaron REFRESH_UNCERTAIN sin más solicitudes.
- Fallo de persistencia inyectado y carreras con recuperación, reautorización y desvinculación. La respuesta antigua no sustituyó el estado posterior. La reserva es de PostgreSQL, sin lease de Redis.
- Se reiniciaron API y dos procesos renew. Sin cambio de versión ni solicitudes por el reinicio. Al hacer exigible la revisión hubo un incremento de versión y una petición. Se recreó una reserva abandonada de un minuto y se reiniciaron los renovadores. Quedó incierta sin otro envío. GET devolvió 200 con error abandoned, reauthorize verdadero y commercial falso.
- Revisión de logs del principal y Vitest sin coincidencias sensibles comprobadas. Se decodificaron 195 claves Redis y se inspeccionaron FixtureConnection y FixtureAudit sin encontrar tokens ficticios en claro. El total de 102 eventos refresh_ok incluye otras pruebas además de los 100 ciclos.

No se desconectó físicamente PostgreSQL ni se probó failover, pérdida de WAL o restauración real.
