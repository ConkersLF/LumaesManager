# Sesiones, cookies y auditoría

## Ciclo

El identificador se genera con 32 bytes aleatorios y se codifica en base64url. El servidor persiste su resumen SHA-256, referencia al usuario, ámbito F03, creación, vencimientos y revocación. El identificador original solo circula como cookie. El navegador no lo conserva en almacenamiento local ni de sesión. El ajuste de tema de la interfaz es independiente.

| Parámetro | Valor |
|---|---|
| Inactividad | 30 minutos desde la última operación autenticada aceptada |
| Límite absoluto | 8 horas desde la creación, aunque haya actividad |
| Cookie | HttpOnly, SameSite=Strict, Path=/, sin Domain y Max-Age de 8 horas. La raíz incluye páginas y BFF |
| Desarrollo y testing | HTTP local en hosts autorizados. No se fuerza Secure en HTTP local |
| HTTPS futuro | La implementación contempla Secure para HTTPS o producción. El proxy TLS y el origen de producción no se han habilitado y deben probarse antes de exposición |

En cada acceso se exige ámbito coincidente y no revocado, disponibilidad de Redis, tiempos válidos y coincidencia de usuario activo, negocio y rol. El control de actualización incluye las fechas de vencimiento. La consulta no renueva el límite absoluto. El cierre marca la sesión como revocada y envía cookie con vigencia cero. El cambio de contraseña, login, negocio o estado del usuario invalida sus sesiones por trigger. La baja y posterior reactivación no recuperan las antiguas. Una sesión ya emitida en otro navegador permanece independiente hasta su cierre, expiración o invalidación general.

## Abuso

Redis ejecuta un script atómico con ventanas de 300 segundos desde el primer incremento. Se admiten seis solicitudes por login normalizado y 60 en total por ámbito durante la ventana. Cuentan también las exitosas. La clave de cuenta contiene un resumen del login. El proceso restringe además las derivaciones simultáneas con un contador local de dos, que no sustituye la cuota de Redis. No se utiliza la IP declarada por el navegador. Respuestas 429 ante exceso de cuota.

## Registro y retención inicial

Los eventos técnicos identifican login_ok, login_denied, login_limited, login_unavailable, auth_store_error, session_required, session_invalid, session_expired, session_unavailable, role_denied, origin_denied y logout. El éxito y el cierre incluyen el identificador interno del usuario. La revocación queda además en revokedAt. La expiración se registra al intentar usar la sesión vencida. El CLI informa del resultado sin mostrar la clave. No hay una bitácora inmutable ni se registra cada rechazo previo del BFF en un almacén central.

Se deshabilitó el registro HTTP automático de Fastify para evitar registrar URL y encabezados completos. Consultar eventos por tipo y hora con acceso restringido a la consola del servicio, sin exportar trazas completas. Compose rota json-file a 5 MB por archivo con tres archivos por contenedor. Es un límite de volumen, no una duración garantizada.

Política propuesta para operación futura: revisión semanal, conservación restringida hasta 30 días para eventos y depuración de registros de sesión expirados o revocados con más de 30 días. No hay tarea de purga automática en F04. Aplicarla requerirá una política acordada y autorización independiente. Referencia de diseño: [gestión de sesiones de OWASP](https://cheatsheetseries.owasp.org/cheatsheets/Session_Management_Cheat_Sheet.html).
