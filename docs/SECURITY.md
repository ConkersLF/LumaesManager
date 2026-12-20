# Seguridad desde el diseño

## Actualización vigente · Post-recuperación (2026-12-20)

Controles verificados e incorporados sobre la base F3 hasta `F10.2B.3B.3B` y `F13.7.1A`:
- **Panel administrativo (`F04`–`F13.7.1A`):** autenticación Argon2id, sesiones opacas con cookie `HttpOnly`/`Secure`/`SameSite`, barrera anti-suplantación en BFF/Fastify, validación estricta en runtime (`@lumaes/contracts`) y rol SQL de solo lectura `lumaes_audit_ro` (`SET TRANSACTION READ ONLY` + `SET LOCAL ROLE`).
- **Entorno comercial aislado (`infrastructure/commercial/`):** cifrado AES-256-GCM versionado (`v2.<kid>`), mTLS interno entre `proxy`/`web`/`api`/`receiver`/`egress`, mediador de egreso fail-closed (`egress.cjs`) con `consume_egress_call` (`SECURITY DEFINER`), validación estricta de scopes (`scope-policy.cjs` manteniendo rechazo `scope_unexpected` para cualquier token fuera de `read`/`write`/`offline_access`) y controles POSIX verificados en `--tmpfs` (`verify-provision.test.cjs`).
- Las dos claves quedaron fuera del repositorio, en C con acceso exclusivo del propietario. El respaldo cifrado del 20 de diciembre se verificó al crearlo y desde disco. Se conservan la copia histórica del 17 y el bundle Git. Se retiró el TAR temporal. Falta guardar las claves fuera del equipo en un medio cifrado separado. Mantener las credenciales del túnel fuera del repositorio y separadas del respaldo. Las exclusiones de [.gitignore](../.gitignore) son una protección adicional. Revisar siempre el índice antes de confirmar cambios.

## Actualización vigente · Fase 3

F3 comprueba ambiente y destino exacto http://wiremock:8080, usa redirect:error y rechaza modo real. El receptor exige una llave aleatoria por ambiente en archivos excluidos de Git. El journal administrativo se limita al host local de desarrollo y conserva hasta 2000 solicitudes sintéticas. En testing se eliminan los puertos del host. WireMock rechaza APP_ENV=production.


**Aplicación local en F2.** La API técnica está disponible en loopback, sin login comercial. Solo acepta tareas sintéticas y ML_MODE=disabled. Web, API, worker y datos usan una red interna; el acceso desde Windows pasa por un proceso TCP con cuatro destinos fijos. Contraseñas aleatorias por ambiente en archivos ignorados. La cuenta de aplicación tiene DML sobre tablas de dominio; el rol de migración posee el esquema. Los dumps locales de datos ficticios se excluyen de Git. El plan de autenticación y cifrado de respaldos de producción continúa vigente.
Uso inicial exclusivo del propietario, con permisos extensibles y sin registro público. Fronteras: navegador → API, webhook público → receptor, worker → proveedor y servicios privados → almacenamiento. Separar identidad del operador y credenciales del canal.

| Superficie | Control propuesto | Verificación futura |
|---|---|---|
| Acceso administrativo | Hash Argon2id con parámetros medidos; sesión opaca aleatoria, digest en servidor, rotación tras login y cambio de privilegio, caducidad por inactividad y absoluta. MFA antes de producción y recuperación auditada | Sesión revocada o cuenta desactivada pierde acceso |
| Navegador | Cookies Secure, HttpOnly y SameSite apropiado, HTTPS, token CSRF y verificación Origin en mutaciones. CORS exacto para frontend propio; escape de contenido, CSP, sin HTML arbitrario | Origen desconocido y acción sin permiso rechazados en servidor |
| Permisos | Rol propietario inicial, permisos por recurso y acción: leer venta, editar grabado, operar taller, resolver envío, administrar integración. Denegar por defecto | Probar acceso directo a objetos ajenos y adjuntos |
| API/webhook | Esquemas de entrada con límites, SQL parametrizado, lista permitida de filtros, rate limits según ruta/cuenta, validación de origen acorde con documentación oficial | Referencias externas arbitrarias rechazadas; evento no confiable nunca basta para autorizar envío |
| Secretos | Tokens cifrados con cifrado autenticado y llave versionada fuera de BD y respaldos. Secretos por ambiente, acceso mínimo; rotar llave recifrando y verificando antes de retirar anterior | Restore aislado con llave custodiada; revocar grant y sesiones comprometidas |
| Adjuntos | Guardar objeto privado con clave aleatoria, hash, límite de tamaño, lista de tipos permitidos y comprobación de contenido. Cuarentena y análisis; servir descarga autorizada de corta duración con disposition segura | Archivo rechazado/inconcluso no llega al taller; verificar autorización por cada lectura |
| Logs y auditoría | Pino con lista permitida de campos; ocultar cabeceras, tokens, mensajes, nombres y diseños. Registrar actor, resultado, causa y correlación; permisos separados de lectura y anexado | Revisar capturas y logs con datos sintéticos marcados |
| Retención | Minimizar compradores y cuerpos; tabla de plazos por categoría pendiente del propietario. Restringir exportaciones, purgar adjuntos y copias al cumplir vigencia | Ensayar borrado y restauración sin reintroducir datos purgados permanentemente |
| Infraestructura | Red privada, servicios sin privilegios, cuentas BD separadas y sin socket Docker en aplicaciones; revisar vulnerabilidades, licencias y actualizaciones antes de fijar imágenes | Comprobar puertos expuestos, permisos y dependencias en cada fase |

Ante incidente: pausar efectos, revocar credencial afectada, preservar auditoría mínima, determinar alcance, conciliar intenciones pendientes y reactivar solo con autorización. Aprobar retención, administración de llaves y recuperación del propietario antes de ventas reales.
