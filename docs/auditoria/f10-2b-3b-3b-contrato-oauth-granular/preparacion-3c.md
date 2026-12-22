# Preparación de F10.2B.3B.3C · 2026-12-20

Se mantiene la [decisión NO-GO](decision-go-no-go.md). La revocación anterior fue confirmada por el propietario. Esta preparación solo caracteriza la política vigente. Ningún identificador de prueba representa un permiso acreditado por Mercado Libre.

## Matriz para revisión

| Entrada | Conducta actual | Evidencia requerida para una propuesta futura |
| --- | --- | --- |
| read y offline_access | Ambos obligatorios en el conjunto clásico | Identificar cómo se concede GET /users/me y cómo se representa el acceso offline |
| write | Opcional en el conjunto clásico | Justificar cualquier escritura por operación y nivel mínimo |
| URN de lectura o escritura | Rechazo completo incluso junto con permisos clásicos | Identificador literal, función, recurso, nivel, obligatoriedad y fuente oficial por fila |
| URN de Mercado Pago o administración, valores desconocidos | Rechazo completo | Mantener excluidos y acreditar ausencia de Mercado Pago |

Distinguir configuración de la aplicación y permisos efectivamente concedidos. No deducir equivalencias de etiquetas del panel, prefijos, longitud ni conteos. Si llega evidencia, contrastarla con la [matriz funcional](matriz-permisos-endpoints.md), sin registrar credenciales ni respuestas OAuth completas. Documentar discrepancias y someter el contrato a revisión independiente antes de solicitar autorización para cambios. No iniciar otro consentimiento.

## Comprobación local en PowerShell desde la raíz *(comando corregido tras auditoría independiente `H-01`)*

En una consola de pruebas independiente en Windows, con dependencias ya instaladas, ejecutar el subconjunto portable (`17` casos aprobados y `31` omitidos de `48`):

~~~powershell
$env:APP_ENV='testing'
$env:RESOURCE_ENV='testing'
$env:ML_MODE='disabled'

.\node_modules\.bin\vitest.cmd run apps/api/test/commercial-environment.test.ts -t 'F10.2B.3B.3C|clasifica sin habilitar|aísla el inventario|valida estrictamente scopes'
~~~

- **Subconjunto portable en Windows vs. suite completa POSIX:** El filtro `-t` ejecuta únicamente los `17` casos sin dependencias POSIX (`common.file`/`loadSecrets`), pasando directamente en Windows PowerShell (`45/48` en todo el archivo sin `-t`; los `3` restantes fallan en Win32 por `process.getuid is not a function` en `common.cjs:14`).
- **Suite completa y regresión con PostgreSQL + Redis (`lumaaudit155` Linux):** Para acreditar los `48/48` casos de `commercial-environment.test.ts` junto con las comprobaciones POSIX reales y la base/cola de testing (`APP_ENV=testing`, `RESOURCE_ENV=testing`, `ML_MODE=disabled`), ejecutar Vitest dentro del contenedor Linux (`lumaaudit155`).

[Suite comercial](../../../apps/api/test/commercial-environment.test.ts) con Vitest 4.1.12. Pasaron 17 casos y 31 quedaron fuera del filtro. Los ocho nuevos cubren dos inventarios diferentes con resumen idéntico de 375 caracteres, seis combinaciones rechazadas sin permisos parciales y la exclusión de nombres por coincidencia parcial. El diagnóstico distingue los inventarios originales, pero el resumen histórico no permite reconstruirlos.

No se ejecutaron la regresión completa, OAuth real, consultas externas ni despliegues. Las variables de prueba son locales al proceso de consola. El entorno comercial sigue en PREPARACION.

## Regresión y revisión interna del contrato

En lumaaudit155 (testing, ML_MODE=disabled, tres redes internas) se montó la suite modificada en solo lectura. El SHA-256 de scope-policy.cjs en la imagen coincidió con el del repositorio.

- Vitest secuencial con la exclusión POSIX habitual completó 819/819 pruebas en 44 archivos (133.23 s). Typecheck y lint finalizaron sin errores.
- La compilación terminó en un contenedor temporal sin red con permiso de escritura en su propia capa. El primer intento con el usuario de ejecución falló por EACCES en dist.
- Los 13 controles POSIX pasaron con la imagen comercial desechable sin red, tmpfs y PREPARACION. El ensayo inicial en la imagen de testing sin ese modo falló al validar la configuración.
- WireMock completó 79/79 escenarios. El monitor verificó OAuth simulado, recuperación y concurrencia con 60 efectos para 60 avisos terminados.

- Chromium completó 60/60 comprobaciones visuales y 52 solicitudes correctas. La vista de consumo respondió 200 sin desbordamiento en 1366 y 390 px. Con la API de pruebas detenida, sales y api-usage devolvieron 503 unavailable. Se verificó la recuperación de la API y se devolvió el laboratorio a su estado detenido.
- Antes y después se comprobaron siete contenedores comerciales en ejecución, sin puertos publicados y con PREPARACION en los cuatro servicios que declaran ML_MODE.

### Revisión del contrato vigente

1. [Política](../../../infrastructure/commercial/scope-policy.cjs) y [procesamiento OAuth](../../../infrastructure/commercial/oauth.cjs) coinciden en exigir read y offline_access. Aceptar write en la respuesta no habilita operaciones comerciales. Una entrada extra tiene prioridad sobre un permiso faltante y rechaza el conjunto entero.
2. El título de una prueba antigua indica rechazo de duplicados. El código y los casos explícitos aceptan duplicados clásicos, normalizan el conjunto y generan una advertencia. El contrato futuro debe decidir este comportamiento expresamente. Una URN repetida sigue siendo desconocida.
3. El [mediador](../../../infrastructure/commercial/egress.cjs) usa el mismo validador en la ventana comercial. La clasificación por familia y nivel solo describe datos. No debe utilizarse para autorizar rutas.
4. El [diagnóstico](../../../infrastructure/commercial/scope-review.cjs) selecciona el rechazo reciente de la generación vigente en PREPARACION, sin tokens ni identidad. Solo scope_missing y scope_unexpected generan intentos de inventario. Un resumen no sustituye los identificadores literales.

Esta revisión del mismo autor no cubre la revisión independiente requerida. Continúa el NO-GO hasta obtener evidencia oficial, revisión independiente y autorización expresa. No se ensayó consentimiento real ni se modificó la política.
