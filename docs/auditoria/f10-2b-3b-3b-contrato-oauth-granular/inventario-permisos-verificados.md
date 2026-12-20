# Inventario de permisos verificados frente a permisos declarados (`App ID 1932960715884204`)

Este inventario contrasta estrictamente el estado de acreditación técnica de cada permiso aplicable a `Lumaes Manager` conforme a la regla de no deducir identificadores ni autorizar capacidades no demostradas.

| Permiso / Módulo funcional | Nivel declarado en proyecto | Nivel operativo interno permitido hoy | Representación literal en token (`scope`) | Estado de acreditación real |
|---|---|---|---|---|
| **Identidad / `Usuarios`** | Lectura y escritura (declarado en DevCenter) | Exclusivamente consulta puntual `GET /users/me` dentro de `AUTORIZACION_PUNTUAL` | **Desconocido** (no acreditado si corresponde a `read`, a una URN específica de usuarios o a otro token) | **Pendiente de evidencia externa** |
| **Comunicación pre y posventa** | Lectura y escritura (declarado en DevCenter) | **Bloqueado** (lecturas diferidas a fase posterior; escrituras prohibidas internamente) | **Desconocido** | **Pendiente de evidencia externa** |
| **Venta y envío de productos** | Lectura (declarado en DevCenter) | **Bloqueado** en entorno comercial actual | **Desconocido** (ejemplos comunitarios citan `urn:ml:mktp:orders-shipments:/read-only`, **no acreditado para esta app**) | **Pendiente de evidencia externa** |
| **Facturación de ventas** | Lectura (declarado en DevCenter) | **Bloqueado** en entorno comercial actual | **Desconocido** | **Pendiente de evidencia externa** |
| **Acceso sin conexión (`offline_access`)** | Requisito reportado para emitir `refresh_token` | Renovación `grant_type=refresh_token` **bloqueada** en mediador y `guard_v3.sql` | **No acreditada en respuesta granular real** (en ejemplos estándar es `offline_access`, pero su presencia literal y forma exacta en el payload real de `375` caracteres no están acreditadas) | **Pendiente de evidencia externa** |
| **Permisos básicos (`read` / `write`)** | Documentados en guías básicas OAuth ML | La presencia de `write` no autoriza escrituras internas | **Incierto bajo esquema granular**: se desconoce si coexistieron o fueron omitidos dentro de los `375` caracteres del intento 2 | **Pendiente de evidencia externa** |
| **Permisos administrativos / otros (`urn:global:admin:...`)** | Sin evidencia de habilitación administrativa adicional | **Prohibido / sin efecto operativo interno** | **Desconocido** (clasificado sin habilitar en `scope-policy.cjs` si siguiera la gramática acotada) | **Pendiente de evidencia externa** |
| **Publicación, Publicidad, Métricas, Promociones** | **Sin acceso declarado** | **Prohibido** | Debe estar ausente; cualquier aparición inesperada requiere rechazo/revisión | **Sin acceso declarado** |
| **Mercado Pago (`urn:mp:...`)** | **Sin acceso; unidad Mercado Libre únicamente** | **Rechazo obligatorio** (`origin` separado) | Prohibido; debe rechazarse explícitamente si llegara `urn:mp:` o equivalente | **Prohibido** |

**Nota sobre suscripciones:** Los tópicos configurados para avisos (`orders_v2`, `messages` Created/Read y `payments`) son notificaciones de entrada al receptor y **no acreditan scopes OAuth ni lectura de APIs**.
