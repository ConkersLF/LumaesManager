# Arquitectura del módulo de API

Market es la fachada interna. Recibe un vínculo confiable, política de servidor, Prisma y transporte controlado. No existe ruta administrativa de proxy, registro en el arranque ni selector de cuenta procedente de un evento. Se preservan la interfaz y los servicios anteriores.

~~~mermaid
flowchart LR
 A[Contexto interno] --> B[Market y guardas F03]
 B --> C[Conexión y permisos SQL]
 C --> D[Descifrado puntual]
 D --> E[Plan cerrado por operación]
 E --> F[Transporte en memoria]
 F --> G[Validación de forma y titularidad]
 G --> H[Proyección mínima]
~~~

client.ts concentra la política de solicitudes. schemas.ts reduce datos y verifica relaciones. connection.ts mantiene sesiones, cifrado y concurrencia. Para incorporar red habrá que revisar el selector y añadir una implementación autorizada detrás de los planes existentes con pruebas de streaming y salida restringida. Se conservan contratos y validadores. No hay sustitución del simulador ni propagación al worker.
