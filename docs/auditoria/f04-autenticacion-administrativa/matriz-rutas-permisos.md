# Rutas y permisos

Las tablas describen rutas de aplicación. Los recursos estáticos del framework que carga el navegador son públicos. No deben contener secretos ni instrucciones reales del comprador. Los métodos no implementados no otorgan acceso.

## Next.js

| Método y ruta | Clase | Control |
|---|---|---|
| GET /login | Pública | Formulario sin datos operativos |
| POST /api/auth/login | Pública controlada | Origen, tipo y tamaño, límite de intentos en API |
| GET /api/auth/session | Administrativa | Estado e identidad mínima con sesión. 401 si falta |
| POST /api/auth/logout | Administrativa | Origen y revocación |
| GET / | Administrativa | Sesión antes del dashboard |
| GET /pedidos y /pedidos/[id] | Administrativa de simulación | Sesión y F03 |
| GET /productos y /laboratorio | Administrativa de simulación | Sesión y F03 |
| GET /api/lab/summary | Simulación | F03 y sesión |
| GET /api/lab/orders y /api/lab/orders/[id] | Simulación | F03 y sesión |
| GET /api/lab/guides/[id] | Simulación | F03, sesión e identificador validado |
| GET /api/lab/listing-rules | Simulación | F03 y sesión |
| POST /api/lab/guides y /api/lab/listing-rules | Simulación | F03, sesión, origen y validación de carga |
| POST /api/lab/runs | Simulación | F03, sesión, origen y catálogo |
| POST /api/lab/reset | Simulación | F03, sesión, origen, confirmación y alcance. run afecta al inspector y wiremock requiere API |

## API NestJS y Fastify

| Método y ruta | Clase | Control |
|---|---|---|
| GET /health/live y /health/ready | Disponibilidad mínima | Sin datos comerciales. Ready conserva ambiente y versión de diagnóstico local |
| POST /auth/login | Entrada de autenticación interna | No exige sesión previa. Sin Origin de navegador, marca de acción, límite y comprobación de contraseña |
| GET /auth/session | Administrativa | Sesión y rol |
| POST /auth/logout | Administrativa | Sesión y control de mutación |
| GET /docs, /docs/*, /docs-json y /docs-yaml | Administrativa | Hook de sesión para Swagger y recursos asociados |
| POST /diagnostics/jobs y GET /diagnostics/jobs/:id | Administrativa | Sesión y control adicional de mutación en POST |
| POST /lab/events y GET /lab/events/:id/result | Interna de simulación | Solo con perfil F03 y llave de servicio, sin capacidad de entrar al panel |
| GET /api/v1/lab/dashboard/summary | Administrativa de simulación | Sesión y F03 |
| GET /api/v1/lab/orders y /api/v1/lab/orders/:id | Administrativa de simulación | Sesión y F03 |
| GET /api/v1/lab/scenarios | Administrativa de simulación | Sesión y F03 |
| GET /api/v1/lab/guides/:id y /api/v1/lab/listing-rules | Administrativa de simulación | Sesión y F03 |
| POST /api/v1/lab/guides y /api/v1/lab/listing-rules | Administrativa de simulación | Sesión, F03, acción interna y llave de laboratorio |
| POST /api/v1/lab/runs y /api/v1/lab/reset | Administrativa de simulación | Sesión, F03, acción interna y llave. Reset global exige confirmación |
| Callback Mercado Libre, webhooks, registro público y administración de usuarios | Sin implementar | No existen controladores para esas funciones |

## Respuestas

401 significa identidad ausente, sesión inválida o vencida, o inicio rechazado. 403 indica falta de autorización, llave o control de origen. 404 identifica rutas deliberadamente no disponibles o recursos inexistentes. El control de autenticación puede ejecutarse antes de resolver una ruta inexistente de API. 429 indica cuota excedida y 503 indica dependencia no disponible.

Las páginas sin cookie redirigen a /login con 307. Con cookie aparente el servidor verifica la sesión antes de acceder a datos. Next puede emitir una instrucción de redirección o notFound dentro de un flujo HTTP 200. El criterio de seguridad es que no se envíe contenido administrativo ni se acepte una operación por ese motivo. Las rutas BFF devuelven estados HTTP explícitos.
