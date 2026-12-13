# Guía para Antigravity · Windows

Usar PowerShell 7, Docker Desktop en contenedores Linux y Microsoft Edge. Trabajar desde D:\Desarrollo\LumaesManager. Se conservan los recursos de lumaui102 para v07 a v10.

## Entorno ya inicializado

~~~powershell
Set-Location D:\Desarrollo\LumaesManager
./scripts/frontend-testing.ps1 start
./scripts/frontend-testing.ps1 seed -Data normal
./scripts/frontend-testing.ps1 check -Data normal
./scripts/frontend-testing.ps1 browser
~~~

La última orden crea la entrada si hace falta y abre Edge en https://127.0.0.1:3447/login con un perfil temporal separado y confianza limitada al certificado efímero por su clave pública. Abrir localmente .local/lumaui102/admin.private.json con un editor privado para introducir login y password de ensayo. No imprimirlos en consola, compartirlos, guardarlos en el navegador ni incorporarlos al frontend. Cerrar la ventana al terminar. Si se reinicia la entrada, lanzar browser de nuevo para usar la huella nueva. Evitar excepciones TLS globales. Si Edge está restringido por política, usar check con Chromium interno.

La pantalla actual sigue mostrando el recorrido histórico. Para probar el contrato, tras iniciar sesión abrir /api/admin/sales o /api/admin/integration desde el mismo origen. No configurar una URL absoluta de API en React. Las páginas nuevas todavía no existen.

## Instalación en una máquina limpia

~~~powershell
./scripts/frontend-testing.ps1 init
./scripts/frontend-testing.ps1 build
~~~

Después seguir la secuencia anterior. init se ejecuta una sola vez y rechaza colisiones. build usa el Dockerfile de aplicación y Dockerfile.monitor con sus dos argumentos. Las descargas de dependencias e imágenes requieren acceso a sus registros. La ejecución se realiza en redes privadas. Para incorporar cambios de código, ejecutar stop, build y la secuencia de inicio. El frontend sirve una compilación Next, sin recarga en caliente. No crear más proyectos por iteración.

## Configuración y operación

El script genera .local/lumaui102/private.env, override.yaml, state y los datos de acceso ficticios. El perfil simulation combina compose.yaml con simulator, testing, oauth, vault e inbox. Variables generadas APP_ENV testing, ML_MODE disabled, POSTGRES_PASSWORD, MIGRATION_PASSWORD, APP_DB_PASSWORD, REDIS_PASSWORD, SIM_KEY, F05_RANDOM, F07_RANDOM, VAULT_MASTER y VAULT_PKCE. Las capas de Compose determinan RESOURCE_ENV, DATABASE_URL, SIM_BASE_URL y FRONTEND_TEST private. No cargar el .env habitual ni definir variables homónimas en la consola.

start inicia PostgreSQL, Redis, WireMock, aplica las migraciones pendientes, ejecuta el seed base y levanta API, worker, web y oauthfake. No inicia monitoreo comercial. Conservar los volúmenes lumaui102_testpg y lumaui102_testredis, redes lumaui102_private y lumaui102_edge, las imágenes lumaui102:test, lumaui102-deps:test y lumaui102-browser:test y la carpeta privada de configuración. La entrada TLS se regenera al iniciar. Las redes usan 10.247.115.0/24 y 10.247.117.0/24. Revisar rangos y puerto antes de instalar en otra máquina.

~~~powershell
./scripts/frontend-testing.ps1 status
docker port lumaui102-edge
./scripts/frontend-testing.ps1 seed -Data exceptions
./scripts/frontend-testing.ps1 check -Data exceptions
./scripts/frontend-testing.ps1 cut
./scripts/frontend-testing.ps1 resume
./scripts/frontend-testing.ps1 seed -Data normal
./scripts/frontend-testing.ps1 stop
~~~

Solo ejecutar docker port con la entrada activa. Resultado esperado 3447/tcp hacia 127.0.0.1:3447. Ningún servicio de Compose debe tener puertos publicados. stop detiene el proyecto y la entrada efímera manteniendo los datos. Si hay conflicto de puertos o red, suspender el arranque y revisar el inventario.

## Regresión independiente

lumareg102 en 10.247.116.0/24 quedó detenido. Para repetir en una instalación nueva usar init y build con -Regression, después start, test, scenarios, monitor, seed -Data exceptions, check -Data exceptions, outage y stop, cada acción con -Regression. En recursos ya inicializados omitir init. Las pruebas de interrupción actúan solo en regresión. No utilizar esta base para trabajo visual.
