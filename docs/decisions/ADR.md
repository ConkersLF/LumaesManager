# Registro de decisiones arquitectónicas

## Actualización vigente · Fase 3

Aplicación de ADR-007/011. WireMock modela estados y fallos HTTP; el generador efímero prepara recursos y secuencias y usa el receptor de Nest. Alternativas consideradas: servidor de simulación adicional o fixtures sin HTTP. Se eligió el perfil local para probar transporte, timeout y registro durable con la infraestructura existente. Coste: journal acotado y estado temporal por instancia. Revisar si los contratos autorizados del canal difieren sustancialmente.


## Aplicación de ADR-003, ADR-005, ADR-006 y ADR-008 en F2

Node 24 aislado en una imagen fijada por digest, PostgreSQL dedicado con dos roles, Redis AOF/noeviction y Compose con DNS interno. En este Docker Desktop, publicar directamente desde una red interna produjo bindings vacíos. Un sexto proceso TCP publica solo en loopback, con destinos fijos y sin credenciales. Alternativa descartada: conectar los servicios de negocio a una red con salida. Coste: mantener un contenedor local adicional. Reconsiderar cuando el motor publique loopback en red interna con aislamiento demostrado.

Cada registro se evalúa por separado. Fecha común de redacción: 2026-11-28.

## ADR-001 · Monolito modular

Fecha: 2026-11-28. Estado: propuesta técnica, pendiente de aprobación del propietario.

| Campo | Registro |
|---|---|
| Contexto | Un equipo pequeño opera un flujo transaccional entre venta y taller. |
| Decisión | Compartir dominio y BD, con API y worker como procesos independientes. |
| Alternativas consideradas | Microservicios o aplicación de un proceso. |
| Consecuencia positiva | Transacciones simples y límites por dominio. |
| Consecuencia negativa | Los cambios comparten calendario de entrega. |
| Riesgo | Acoplamiento entre módulos. |
| Reconsiderar cuando | Equipos autónomos o carga independiente demostrada. |

## ADR-002 · Monorepo

Fecha: 2026-11-28. Estado: propuesta técnica, pendiente de aprobación del propietario.

| Campo | Registro |
|---|---|
| Contexto | Web, worker y API comparten validaciones. |
| Decisión | Un workspace pnpm con contratos, configuración y adaptadores. |
| Alternativas consideradas | Repositorios separados; Turborepo desde el inicio. |
| Consecuencia positiva | Cambio de contrato coordinado. |
| Consecuencia negativa | Hay que vigilar dependencias internas. |
| Riesgo | Ciclos y builds lentos. |
| Reconsiderar cuando | Mediciones de compilación justifican orquestador. |

## ADR-003 · Node y TypeScript

Fecha: 2026-11-28. Estado: propuesta técnica, pendiente de aprobación del propietario.

| Campo | Registro |
|---|---|
| Contexto | Se requiere portabilidad con tipos compartidos. |
| Decisión | Proponer Node LTS y TS estricto; resolver Node 26/Prisma antes de fijar. |
| Alternativas consideradas | Runtime 24 LTS aislado; otra capa de datos. |
| Consecuencia positiva | Un lenguaje para tres procesos. |
| Consecuencia negativa | Validación adicional de engines y peers. |
| Riesgo | Runtime distinto en host y agente. |
| Reconsiderar cuando | Matriz oficial y pruebas en ambas plataformas. |

## ADR-004 · Next.js y NestJS

Fecha: 2026-11-28. Estado: propuesta técnica, pendiente de aprobación del propietario.

| Campo | Registro |
|---|---|
| Contexto | La administración web y la API móvil futura evolucionan por separado. |
| Decisión | Next para web; Nest/Fastify para REST autenticada. |
| Alternativas consideradas | SPA estática y Fastify sin Nest. |
| Consecuencia positiva | API reusable y módulos inyectables. |
| Consecuencia negativa | Dos procesos de aplicación interactiva. |
| Riesgo | Duplicar negocio en rutas web. |
| Reconsiderar cuando | Coste operativo supera beneficios medidos. |

## ADR-005 · PostgreSQL

Fecha: 2026-11-28. Estado: propuesta técnica, pendiente de aprobación del propietario.

| Campo | Registro |
|---|---|
| Contexto | Ventas, confirmaciones y reservas requieren integridad. |
| Decisión | Una BD propia con FK, unicidad y outbox. |
| Alternativas consideradas | SQLite o almacén documental. |
| Consecuencia positiva | Recuperación consistente y consultas relacionales. |
| Consecuencia negativa | Operar backups y migraciones. |
| Riesgo | Contención por consultas prolongadas. |
| Reconsiderar cuando | Medición demuestra límite de escalabilidad. |

## ADR-006 · Redis y BullMQ

Fecha: 2026-11-28. Estado: propuesta técnica, pendiente de aprobación del propietario.

| Campo | Registro |
|---|---|
| Contexto | Hay esperas, ráfagas y tareas programadas. |
| Decisión | Cola de transporte con trabajo recuperable en PostgreSQL. |
| Alternativas consideradas | Cola solo en PostgreSQL o broker administrado. |
| Consecuencia positiva | Concurrencia controlada y reintentos diferidos. |
| Consecuencia negativa | Otro servicio que observar. |
| Riesgo | Pérdida de cola o doble entrega. |
| Reconsiderar cuando | Volumen mínimo o mantenimiento excesivo. |

## ADR-007 · Simulación del canal

Fecha: 2026-11-28. Estado: propuesta técnica, pendiente de aprobación del propietario.

| Campo | Registro |
|---|---|
| Contexto | Faltan credenciales y permisos reales. |
| Decisión | WireMock aislado y puertos internos comunes. |
| Alternativas consideradas | Dobles en memoria o usuarios oficiales de prueba. |
| Consecuencia positiva | Reproducir fallos de red sin compradores. |
| Consecuencia negativa | Mantener fixtures y escenarios. |
| Riesgo | Divergencia frente al proveedor. |
| Reconsiderar cuando | Cambio documental o primer acceso de prueba autorizado. |

## ADR-008 · Docker Compose

Fecha: 2026-11-28. Estado: propuesta técnica, pendiente de aprobación del propietario.

| Campo | Registro |
|---|---|
| Contexto | La PC aloja servicios independientes. |
| Decisión | Proyecto lumaes-manager, recursos privados, puertos loopback. |
| Alternativas consideradas | Servicios nativos o Kubernetes. |
| Consecuencia positiva | Aislamiento y despliegue repetible. |
| Consecuencia negativa | Consumo de disco y memoria. |
| Riesgo | Colisiones por nombres o puertos. |
| Reconsiderar cuando | Capacidad insuficiente o exigencia de alta disponibilidad. |

## ADR-009 · Windows local y Linux en producción

Fecha: 2026-11-28. Estado: propuesta técnica, pendiente de aprobación del propietario.

| Campo | Registro |
|---|---|
| Contexto | Se desarrolla en D: y el taller requiere operación continua. |
| Decisión | Mantener Windows y WSL existentes; despliegue Linux futuro con rutas relativas. |
| Alternativas consideradas | Desarrollo exclusivo en Linux o depender de PC encendida. |
| Consecuencia positiva | Respeta entorno y facilita operación 24/7. |
| Consecuencia negativa | Validar rutas, permisos y binarios en ambos. |
| Riesgo | Diferencias de filesystem. |
| Reconsiderar cuando | Pruebas de portabilidad fallan. |

## ADR-010 · PWA y móvil

Fecha: 2026-11-28. Estado: propuesta técnica, pendiente de aprobación del propietario.

| Campo | Registro |
|---|---|
| Contexto | El propietario consulta pedidos fuera del escritorio. |
| Decisión | Web mobile-first, PWA en F8, evaluar React Native y Expo en F12. |
| Alternativas consideradas | Nativo desde el inicio. |
| Consecuencia positiva | Prioriza el circuito comercial. |
| Consecuencia negativa | Capacidades de push dependen de plataforma. |
| Riesgo | Privacidad de caché y notificaciones. |
| Reconsiderar cuando | Función imprescindible requiere API nativa. |

## ADR-011 · Eventos e idempotencia

Fecha: 2026-11-28. Estado: propuesta técnica, pendiente de aprobación del propietario.

| Campo | Registro |
|---|---|
| Contexto | Los avisos se repiten y el proveedor puede aceptar antes de un timeout. |
| Decisión | Inbox, outbox y clave de intención comercial; incertidumbre requiere conciliación. |
| Alternativas consideradas | Escritura dual o reenvío automático al fallar. |
| Consecuencia positiva | Recuperación verificable. |
| Consecuencia negativa | Más estados y revisión humana. |
| Riesgo | Ausencia de evidencia concluyente. |
| Reconsiderar cuando | Proveedor ofrece idempotencia documentada y probada. |

## ADR-012 · Identidad y seguridad

Fecha: 2026-11-28. Estado: propuesta técnica, pendiente de aprobación del propietario.

| Campo | Registro |
|---|---|
| Contexto | Uso inicial por propietario con más roles a futuro. |
| Decisión | Sesión opaca y RBAC; grant OAuth del canal separado y cifrado. |
| Alternativas consideradas | OIDC administrado o token de larga duración en navegador. |
| Consecuencia positiva | Revocación inmediata y menor exposición. |
| Consecuencia negativa | Custodiar sesiones y recuperación. |
| Riesgo | Robo de cuenta o CSRF. |
| Reconsiderar cuando | Aparecen SSO corporativo o nuevos clientes. |

## ADR-013 · Adjuntos privados

Fecha: 2026-11-28. Estado: propuesta técnica, pendiente de aprobación del propietario.

| Campo | Registro |
|---|---|
| Contexto | Diseños y fotografías contienen información del comprador. |
| Decisión | Separar bytes privados y metadatos PostgreSQL, cuarentena y acceso autorizado. |
| Alternativas consideradas | Blob en la BD o almacenamiento de objetos gestionado. |
| Consecuencia positiva | BD ligera y control por revisión. |
| Consecuencia negativa | Respaldo coordinado de dos almacenes. |
| Riesgo | Archivos huérfanos o divulgación. |
| Reconsiderar cuando | Escala, múltiples hosts o requisitos de durabilidad. |

## ADR-014 · Ausencia temporal de Git

**Actualización tras el commit e75f3eb.** El propietario dio por concluida la exclusión temporal. Git se utiliza localmente y el propietario se encarga de cada push a GitHub. El registro siguiente conserva la decisión inicial.

Fecha: 2026-11-28. Estado: restricción vigente del propietario; procedimiento de respaldo propuesto.

| Campo | Registro |
|---|---|
| Contexto | El propietario excluyó Git y GitHub de esta etapa. |
| Decisión | Un editor por archivo y respaldo selectivo previo dentro de la raíz. |
| Alternativas consideradas | Control de versiones local cuando se autorice. |
| Consecuencia positiva | Recuperación de cambios focalizados. |
| Consecuencia negativa | Sin merge ni historial completo. |
| Riesgo | Sobrescritura o pérdida de disco. |
| Reconsiderar cuando | El propietario autoriza control de versiones o respaldo externo. |
