# Plan de implementación · F01

Propuesta para una intervención posterior. No se ejecutó ninguna actividad de implementación. Mantener las puertas de docs/ROADMAP.md para F9–F11. Adelantar un piloto requiere decisión del propietario.

## P0 · Antes de cualquier conexión real

| Orden | Dependencia | Trabajo | Criterio de salida |
|---|---|---|---|
| 1 | Revisión del árbol por el propietario | Congelar una revisión reproducible con archivos locales necesarios y separar la configuración de pruebas | En entorno desechable, instalación con lockfile congelado, compilación, tipos, lint, cinco migraciones desde cero, 49 casos de referencia y 79 escenarios inventariados. Registrar cambios de conteo y resolver la intermitencia en 2 |
| 2 | 1 | Corregir lectura de diagnóstico y resultado de venta tras reproducir R1 | Barrera determinista, ciclos y criterios de [R1](riesgos.md) cumplidos. Ningún resultado terminal incoherente |
| 3 | 1 | Separar perfiles, credenciales, bases, Redis, permisos, colas, redes e imágenes. Rechazar combinaciones desconocidas al arrancar | Simulación solo alcanza WireMock, sin secretos reales. Monitoreo carece de operaciones comerciales de escritura. Producción arranca con automatización desactivada. Pruebas negativas de destino, redirección, trabajo cruzado y configuración incompleta |
| 4 | 3 | Autenticar operadores, comprobar negocio y rol en servidor, proteger sesiones y mutaciones, limitar frecuencia y sanear trazas | Anónimo rechazado, operador ajeno sin acceso, sesión revocable, solicitudes cruzadas bloqueadas. Marcadores sensibles ausentes en logs y telemetría |
| 5 | 3 y 4 | Implementar OAuth contra un doble local. Vincular state de un uso, sesión, cuenta y verificador PKCE aleatorio con desafío S256. Canjear código en servidor con URI exacta, validar vendedor, cifrar y versionar credenciales | Rechazar state ausente, repetido, vencido o ajeno, código reutilizado, denegación y cuenta incorrecta. Ningún token en navegador, URL de retorno interna o logs. Probar rotación de claves |
| 6 | 5 | Renovar antes de vencimiento con exclusión por cuenta, doble lectura y actualización condicional de versión. Tratar expiración, revocación, respuesta ambigua y desconexión | Veinte solicitudes concurrentes provocan una renovación efectiva. Una respuesta tardía no sobrescribe la nueva. Un 401 de lectura admite recuperación acotada. Revocación suspende trabajos y exige reconexión |
| 7 | 2 y 3 | Diseñar bandeja de entrada durable y publicación recuperable en la misma transacción local. Asignar clave estable por entrega, separar recurso de evento y registrar estados, intentos y errores | Inyectar caída antes y después del encolado, pérdida de Redis y reentrega tras retención. Cada evento aceptado queda procesado o visible para revisión. Ninguna pérdida silenciosa |
| 8 | 7 | Despachar por tema, consultar fuente actual, serializar por recurso y conciliar periódicamente. Separar errores definitivos, límites de tasa, fallos temporales y resultados inciertos | Ensayar duplicados, entregas 2–1, eventos sin clave, ausentes y simultáneos, 429 y 5xx. Respetar espera indicada cuando exista, aplicar retroceso con dispersión, alertar y permitir reproceso auditado sin regresión de estado |

## P1 · Publicación mínima y monitoreo

**Dependencias:** P0 para el entorno real, revisión de permisos efectivos y contrato vigente del proveedor, autorización del propietario y aprobación de DevCenter para el piloto. La demo puede avanzar independientemente tras 3 y 4 si permanece aislada.

| Destino | Diseño propuesto | Verificación previa a apertura |
|---|---|---|
| demo.lumaes.store | Despliegue independiente con datos sintéticos, sin secretos compartidos ni rutas a redes reales. Preferir vistas de lectura. Si se permiten corridas, aislar sesiones y cuotas | Sin acceso a datos de otra sesión, administración WireMock, reset global, colas internas o proveedor. Destrucción de demo sin impacto operativo |
| api.lumaes.store | HTTPS con lista cerrada de método y ruta. GET /auth/mercadolibre/callback y POST /webhooks/mercadolibre. Inicio de autorización desde panel autenticado. Límites de cuerpo, tiempo y frecuencia | Métodos ajenos, /lab, /api/v1/lab, /diagnostics, documentación y salud interna inaccesibles públicamente. Sin parámetros sensibles en registros. Acuse solo tras persistencia durable |
| manager.lumaes.store | Panel autenticado con MFA, roles, cookies seguras limitadas al host, protección CSRF, acceso interno al backend y auditoría | Probar aislamiento entre negocios, expiración y revocación, acceso directo por identificador y denegación de funciones administrativas |
| rem.lumaes.store | Mantener configuración, rutas y certificados existentes. Preparar cambios aditivos independientes y reversión limitada a los tres nombres nuevos | En futura ventana autorizada registrar referencia de servicio antes y después. Ante regresión retirar solo cambios nuevos |

1. Verificar con documentación y permisos aprobados los esquemas, autenticidad disponible, límites, tiempos de acuse y operaciones con efectos secundarios. Validar aplicación, vendedor, tema y formato de recurso. Construir rutas desde identificadores permitidos. No seguir URLs arbitrarias del aviso.
2. Construir modelos de lectura por cuenta para orders_v2, payments, shipments y messages Created/Read. Distinguir venta, pack, líneas, pago, cancelación, envío e hilo. Evitar consultas que marquen mensajes leídos. Excluir cualquier operación cuyo efecto sea incierto.
3. Probar primero con fixtures contractuales. Después de autorización, limitar el piloto a una cuenta y periodo acordados. Permitir únicamente las lecturas aprobadas y el intercambio OAuth indispensable. Deshabilitar envío, carga de archivos, cambios de estado y acuses comerciales incluso desde la cola.
4. Aceptación del piloto: comparar una muestra acordada con la fuente, explicar diferencias, verificar recuperación de avisos faltantes, cero escrituras comerciales en trazas de salida y desconexión efectiva. Si falla un control, suspender consumo real y conservar evidencia saneada.

## P2 · Producción con efectos expresamente autorizados

- **Después del piloto**, validar mapeo de publicación, SKU y variante por cuenta, reglas versionadas, plantillas, guías y motivos permitidos. Probar estado pagado, cancelación tardía, pack mixto, historial previo, restricción, adjunto rechazado y regla ausente. Toda duda debe derivar a revisión sin envío.
- **Tras validar reglas**, asociar por línea y unidad texto, tipografía, evidencia, autor y fecha de confirmación. Recalcular plazos con fuente de despacho, reloj actual y zona del negocio. Probar cambio de fecha, falta de fecha, respuesta parcial y corrección. Ninguna pieza incompleta debe liberarse.
- **Antes de enviar**, ejecutar decisiones en seco, validar reserva única de contacto y conciliación de R3. Simular dos workers, caída antes y después del POST y respuesta perdida. Exigir como máximo un envío por intención y bloqueo visible del caso incierto.
- **Antes de activar**, probar carga, restauración, alertas y reversión. Habilitar solo cuenta, regla, acción y cupo aprobados. Registrar quién autorizó y cuándo. Probar apagado inmediato incluso con trabajos pendientes, revisión manual y retorno a lectura. Cualquier duplicado o contacto no permitido detiene la automatización.

## P3 · Facturación independiente

Tras estabilizar el piloto, confirmar alcance y permisos para periodos, documentos, PDF/XML, notas de crédito, cargos y bonificaciones. Evaluar FacturasML por separado. Diseñar sincronización incremental con reanudación, integridad documental, acceso restringido y conciliación por periodo. Aceptar tras repetir una importación sin duplicados y reconciliar importes y documentos faltantes. No condiciona la primera lectura real.

## Referencia para reproducir la revisión

Versiones declaradas en package.json raíz, apps/*/package.json, packages/database/package.json, pnpm-lock.yaml, infrastructure/docker/Dockerfile y Compose. Node 24, pnpm 10.34.9, TypeScript 5.9.3, Vitest 4.1.12, NestJS 11.2.12, Fastify 5.12.8, BullMQ 5.81.6 en API y worker, Prisma y adapter-pg 7.10.1, sharp 0.35.5, Next 16.4.6, React 19.3.1, PostgreSQL 18, Redis 7.4 y WireMock 3.13.2. No se evaluaron vulnerabilidades de versiones instaladas.

El manifiesto raíz ofrece build, typecheck, lint, test, dev, sim y format, este último escribe archivos. scripts/manage.ps1 opera ambientes, migración, seed, prueba y respaldo. scripts/simulator.mjs selecciona proyecto y perfil, y puede generar la clave local al iniciar. scripts/verify-restore.ps1 y fingerprint.sql son referencias de recuperación. No ejecutar estos flujos contra el entorno del propietario durante una auditoría de lectura.

