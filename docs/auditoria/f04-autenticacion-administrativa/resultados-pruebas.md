# Pruebas y evidencia

## Validación técnica

| Prueba | Resultado |
|---|---|
| Imagen de aplicación | pnpm install con lockfile congelado y pares estrictos. Generación de Prisma Client 7.10.1 y compilación correctas |
| Tipos y ESLint | Finalizaron sin error |
| Migraciones | Instalación limpia 6/6 y actualización sintética 5 → 6 correctas |
| Vitest | 117 aprobadas en 15 archivos. 83 de referencia, 33 nuevas en admin.test.ts y una de fallo cerrado en admin-outage.test.ts |
| Simulación | 79 PASS, identificadores únicos contrastados con los 79 de catalog.json |
| Aprovisionamiento | Alta ficticia, rechazo de segundo propietario, recuperación, cambio efectivo de contraseña e invalidación previa comprobados en base de actualización |

Se mantuvieron los cinco casos históricos de diagnostics.test.ts. Para consultar OpenAPI, dashboard y trabajos se usa ahora un usuario de prueba con una sesión emitida por la API. El receptor de fixture conserva su identidad de servicio independiente. No se volvió a ejecutar el ensayo separado de 1,200 trabajos.

Las pruebas nuevas cubren normalización, contraseña errónea, login inexistente, deshabilitación y reactivación, expiración por ambos plazos, rotación, cierre y reutilización, permisos por rol y negocio, denegación de cabeceras de identidad, cuota por cuenta, CSRF, acceso directo, páginas y BFF. El fallo de Redis se inyectó en una prueba unitaria. No se interrumpieron los servicios habituales.

## Verificaciones HTTP y navegador

- Sin sesión, las cinco páginas protegidas devolvieron 307 hacia /login. Con cookie falsa el test comprobó redirección o instrucción de login en el flujo y ausencia del marcador de pedido de demostración. Se verificaron 401 en consultas directas, Swagger y BFF.
- Sin sesión, POST de corridas, reset, reglas y guías devolvieron 401. Con sesión, pedidos, detalle, resumen, reglas y PNG devolvieron 200. Una corrida B devolvió 201. El cierre devolvió 200 y la reutilización directa de la cookie revocada devolvió 401.
- Chromium y Playwright se ejecutaron dentro de la red privada, sin publicación de puertos, con tráfico de páginas restringido al origen local. Se comprobó un rechazo 401, inicio 200, dashboard y navegación a pedidos, detalle, productos y laboratorio con HTTP 200. Después del cierre se verificó /login y estado de autenticación 401.
- En los logs disponibles de la API no aparecieron los marcadores buscados de cookies, hashes, contraseñas, llaves internas o cadenas de PostgreSQL. Es una búsqueda por patrones, no una auditoría exhaustiva del host.

## Incidencias resueltas

La primera compilación no admitía eval en la interfaz Redis expuesta por BullMQ. Se utilizó un cliente ioredis específico. La primera redirección de Next produjo un error de URL relativa. Se corrigió con destino local fijo verificado y healthcheck independiente. El primer recorrido de capturas se detuvo en la selección del aviso de error. Se delimitó al formulario y se completó de nuevo el recorrido. Al reanudar se arrancó únicamente el WireMock del proyecto de pruebas que estaba detenido.

## Capturas originales

Se verificó que los campos estuvieran vacíos antes de cada captura. Los PNG no se recortaron ni reescalaron.
- [01-escritorio](capturas/01-escritorio.png) · 1920×1080
- [02-portatil](capturas/02-portatil.png) · 1366×768
- [03-tableta](capturas/03-tableta.png) · 820×1024
- [04-movil](capturas/04-movil.png) · 390×844
- [05-oscuro](capturas/05-oscuro.png) · 1366×768
- [06-error](capturas/06-error.png) · 1366×768
- [07-panel](capturas/07-panel.png) · 1366×768
- [08-cierre](capturas/08-cierre.png) · 1366×768
