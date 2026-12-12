# Arquitectura de autenticación

## Flujo de confianza

1. Next.js sirve /login y acepta usuario y contraseña mediante POST JSON de origen local comprobado. El formulario controla la carga, la visibilidad y el error genérico. Al fallar limpia ambos campos. No procesa destinos de retorno elegidos por el cliente.
2. El BFF limita la lectura a 4096 bytes, construye una solicitud nueva al origen interno fijo y no copia encabezados de identidad ni de proxy. Redirecciones externas desactivadas. Solo reenvía el identificador de sesión con formato válido. La API verifica la credencial y emite una cookie que Next retransmite sin guardar el valor en JavaScript.
3. El proxy de Next adelanta la redirección por ausencia de cookie. Cada página comprueba la sesión en servidor antes de consultar datos. guardLab aplica F03 y consulta la identidad antes de servir incluso datos de demostración. El cliente interno de laboratorio lleva la cookie a la API.
4. Un hook onRequest de Fastify aplica la protección a los controladores Nest y a Swagger. Exceptúa controles de salud, login y dos rutas del receptor simulado con verificación de servicio propia. Una marca de acción interna no representa una identidad. Un cliente directo necesita sesión válida para leer datos administrativos. Para las escrituras de laboratorio se conserva además el control de la llave de simulación.
5. Las sesiones y el estado del usuario residen en PostgreSQL. El permiso requiere active, negocio del taller local y rol OWNER. Un operador de otro negocio se deniega aunque tenga el mismo rol. El catálogo y proyecciones siguen siendo del único taller autorizado. Esta versión no pretende ofrecer aislamiento multiempresa general.

## Decisiones

Se reutilizaron Node.js 24, NestJS, Next.js y Prisma. La API declara ioredis 5.11.1, ya presente en el lockfile como dependencia transitiva. Un cliente específico permite la operación atómica de límites sin depender de métodos ausentes de la interfaz Redis que expone BullMQ. No se incorporó una biblioteca de JWT. Un identificador opaco permite revocar en servidor y no transporta atributos persistentes de autorización.

Se eligió scrypt asíncrono de node:crypto, disponible sin módulos nativos adicionales. El formato interno scrypt-v1 identifica N=131072, r=8, p=1, sal aleatoria individual de 16 bytes y salida de 64 bytes. El límite de memoria del derivador es 192 MiB por operación. Comparación con timingSafeEqual. Un usuario desconocido también requiere derivación con material ficticio. Esta elección sigue la alternativa documentada por [OWASP para almacenamiento de contraseñas](https://cheatsheetseries.owasp.org/cheatsheets/Password_Storage_Cheat_Sheet.html). No se diseñó una primitiva propia.

## Amenazas y límites

| Amenaza | Respuesta |
|---|---|
| Adivinación y enumeración | Respuesta común a credenciales fallidas, derivación equivalente y límites de cuenta y globales. No se promete igualdad exacta de latencia |
| Fijación y robo de sesión | Identificador nuevo al entrar, invalidación del anterior presentado, cookie HttpOnly, vencimiento y comprobación en servidor |
| CSRF y redirección abierta | Origen exacto según host permitido, Fetch Metadata cuando existe y destinos fijos. La API exige ausencia de Origin y marca de acción para POST administrativos. Sin CORS permisivo |
| Encabezados fabricados | No se acepta identidad por rol, IP o usuario enviados por el cliente. No se confía en X-Forwarded-For |
| Acceso directo y rutas ocultas | Control de servidor en API, BFF y páginas. Protección de documentación y diagnóstico |
| Servicio caído | La ruta protegida falla cerrada. Redis es necesario para límites y consulta de sesión, PostgreSQL para identidad y revocación |
| Escalada desde simulación | La política de F03 sigue siendo previa al uso del laboratorio. Login no habilita otras capacidades |

La seguridad depende del control del host, la red privada, los procesos locales y el acceso a Docker y PostgreSQL. No protege frente a control completo del servidor ni sustituye controles contra XSS.
