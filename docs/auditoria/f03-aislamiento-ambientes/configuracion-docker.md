# Operación local y Docker

## Separación efectiva

| Recurso | Desarrollo | Testing |
|---|---|---|
| Proyecto de los lanzadores | lumaes-manager | lumaes-manager-test-f03 |
| Configuración | .env | .env.testing |
| Imagen de aplicación | lumaes-manager-app:0.1.0 | lumaes-manager-app:f03-testing |
| Base | postgres / lumaes | postgres-testing / lumaes_test |
| Redis | redis | redis-testing |
| Volúmenes lógicos | pgdata, redisdata | testpg, testredis |
| Red | private interna y puente local para desarrollo | private interna, sin puertos publicados |
| Credenciales | Generadas por ambiente | Generadas separadamente y diferenciadas por el overlay |

Se eligió un proyecto nuevo para testing. El antiguo lumaes-manager-test y sus volúmenes no se convierten ni se reutilizan. La inicialización SQL toma el nombre de POSTGRES_DB mediante psql y conserva los permisos sobre el destino correspondiente. Solo se ejecuta al preparar un volumen vacío. Los nombres alternativos de red no eliminan el alias estándar del servicio en su propia red. Las aplicaciones exigen el destino que corresponde a su ambiente.

## Arranque futuro en desarrollo

Desde la raíz, en PowerShell sin variables de aplicación heredadas, revisar que se trata de un proyecto de desarrollo local ficticio y que sus respaldos están disponibles. El arranque de los lanzadores puede aplicar migraciones y seed. No usar estas recetas sobre bases del propietario durante una validación aislada.

~~~powershell
./scripts/manage.ps1 validate -Environment development
node scripts/simulator.mjs start
node scripts/simulator.mjs run B
~~~

validate inicializa la configuración si no existe. El segundo comando usa el perfil de simulación, compila la imagen y habilita las pantallas locales. El arranque base de manage.ps1 sin el overlay no incluye el laboratorio. El puente de desarrollo mantiene los puertos locales 3000, 3001, 5434 y 6380 y agrega 8085 en simulación. No tunelizar el puente, Swagger ni la administración de WireMock.

## Testing futuro con lanzadores

Verificar antes que el proyecto de pruebas y sus volúmenes no pertenecen a otra sesión y son desechables. Si se necesita una ejecución completamente nueva, usar la variante con nombre único descrita debajo. No ejecutar comandos de prueba contra development.

~~~powershell
./scripts/manage.ps1 validate -Environment testing
node scripts/simulator.mjs --testing start
./scripts/manage.ps1 test -Environment testing
node scripts/simulator.mjs --testing test
node scripts/check-dockerignore.mjs
~~~

El comando test de manage ejecuta tipos, ESLint y Vitest en la API ya iniciada. El test de simulator ejecuta el catálogo en el mismo proyecto de testing. No confundir stop del simulador con la retirada de todos los servicios. Las operaciones de respaldo y restauración del script quedan limitadas a desarrollo.

## Método aislado usado en F03

Se preparó un árbol de 190 archivos controlados y tres altas, sin .git, .local, dependencias previas ni configuraciones privadas. Se verificaron los tres proyectos temporales lumaf03a79, lumaf03b79 y lumaf03c79. El primero contenía señuelos y sirvió para detectar regresiones. Los dos últimos usaron el árbol limpio, y el tercero verificó el formato de líneas final.

Para repetir de forma independiente, reservar un nombre nunca usado, generar secretos efímeros externos y definir APP_ENV testing y ML_MODE disabled en el proceso aislado. Usar un archivo de entorno vacío explícito para evitar la carga implícita del local. Combinar en orden compose.yaml, infrastructure/docker/compose.simulator.yaml, infrastructure/docker/compose.testing.yaml y un override externo que solo asigne una etiqueta exclusiva a api, worker, migrate, web y localhost. Usar --profile simulation. Comprobar en memoria redes, nombres, montajes de lectura y ausencia de puertos antes de iniciar. No imprimir la configuración interpolada.

Ejecutar build api, levantar postgres, redis y wiremock con espera de salud, run --rm migrate y luego levantar api, worker y web. No levantar localhost. Ejecutar seed, typecheck, lint, test y node /lab/lab.mjs test dentro de api. Revisar red, vistas y resultados. Retirar únicamente recursos de la identidad temporal verificada.

## Contexto de construcción

.dockerignore amplía la exclusión de ambientes privados, variantes con prefijo y sufijo, configuraciones npm, claves, certificados, almacenes, bases, respaldos, temporales, archivos ZIP y capturas. Mantiene manifiestos, lockfile, fuentes, Prisma, SQL, catálogos, PNG de guías y pruebas. El nuevo script usa un directorio temporal solo con nombres y contenido ficticios, copia las reglas y exporta una imagen FROM scratch a disco local sin red. Verifica 28 ausencias y diez presencias. No necesita configuraciones ni credenciales reales.
