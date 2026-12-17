# F13.2 · vigencia concesiones

El permiso se concede explícitamente por el BFF administrativo de F13.1, que valida autenticación, origen, negocio y versión. La instalación de esquemas y el inicio del agente no emiten permisos. Cada ensayo utiliza una ventana limitada de 60 minutos con cierre humano o de controlador de prueba explícito. El administrador cierra sesión después de la operación.

El mediador compara clock_timestamp con la vigencia, la versión, el estado de revocación y la conexión. EXPIRED, REVOKED, STOP o STALE impiden efectos nuevos. El agente deja de iniciar trabajo ante denegaciones de autoridad. El cierre del navegador o de la sesión no afecta al permiso durable. La obtención de otra autorización es una decisión separada. No hay renovación automática.

Para pruebas de 24, 48 o 72 horas se requiere una política revisada de continuidad, límite acumulado, control de revocación y supervisión auditable. No basta con ampliar una fecha de expiración ni con renovar OAuth. Ninguna de estas políticas comerciales se habilitó aquí.

