# Verificación independiente del árbol

git clone --no-hardlinks --no-checkout --no-tags desde el repositorio local a una carpeta nueva. Se retiró origin solamente en la copia, se seleccionó fe19971ea1e2049d212124277deab56936b335d9 en detached y se verificó git fsck --full --no-dangling. Inicialmente no había archivos ignorados, cambios ni alternates. Los 480 identificadores de blob y rutas coincidieron con el original.

## Reproducción

Seguir docs/CONSOLIDACION-F10-2A-1.md. Para evitar colisiones se instanció en memoria la rama Regression de scripts/frontend-testing.ps1 desde la copia. Los únicos ajustes de ejecución fueron cambiar el nombre lumareg102 a lumack102a1, el bloque 116 a 118 y la resolución de la raíz a la carpeta del clon. No se guardaron cambios en el script. El BAT está deliberadamente asociado a los dos proyectos del propietario y no debe ejecutarse para actualizar un clon simultáneo.

1. Verificar espacio y rutas, después init con perfil simulation. Credenciales y claves nuevas. APP_ENV testing, ML_MODE disabled. Sin .env habitual. Sin publicación ni entrada comercial.
2. build con Dockerfile y Dockerfile.monitor, APP y DEPS pasados explícitamente. Se aprovecharon capas Docker previamente disponibles. Se confirmó pnpm install --offline --frozen-lockfile --strict-peer-dependencies en una instancia sin red de la etapa deps. No se acredita una instalación sin caché. Las descargas necesarias en construcción dependen de los registros de paquetes.
3. Prisma generate y build integrados en la imagen. start aplicó diez migraciones a almacenamiento independiente y seed sintético. Se comprobaron diez migraciones finalizadas y market_disabled validado en PostgreSQL.
4. test y scenarios. Ejecutar seed y check con cada perfil. Respetar las ventanas F04 de cinco minutos entre inicios repetidos. Las sondas complementarias externas solo accedieron a los recursos de esta composición y no forman parte de la aplicación.
5. stop sobre el proyecto temporal. No se eliminaron volúmenes.

No se necesitó copiar configuraciones personales, archivos de acceso o desarrollos fuera de Git. Los archivos locales que necesita la operación de testing se generan por init y seed. Se requiere PowerShell 7, Docker Compose moderno y, para la entrada Windows, Node y Edge.
