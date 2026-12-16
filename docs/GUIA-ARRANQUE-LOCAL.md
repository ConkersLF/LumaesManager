# Lumaes Manager · Guía de arranque local en Windows

## Acceso de prueba en Chrome · 2026-12-15

El BAT usa Google Chrome con perfil aislado y certificado local. Abre Personalizaciones F12 con 10 y consulta su cuenta de prueba con 17 (3450). Para el entorno habitual usa 3 y 18 (3447). Son cuentas distintas. La ventana muestra los datos locales en modo de solo lectura. La cuenta se conserva al reiniciar. La sesión y la conexión simulada tienen vencimientos independientes.


## 2026-12-15 · Personalizaciones F12 en Windows

Usa scripts/actualizar-lumaes.bat, opción 9 para iniciar lumaf12local y 10 para abrir Chrome en https://127.0.0.1:3450/login. La cuenta sintética está en .local/lumaf12local/admin.private.json. La opción 11 actualiza con respaldo, 12 cambia de generación con confirmación, 13–15 muestran estado, registros y validación, 16 detiene sin borrar. Si recibes 429 espera cinco minutos. Las opciones 1–8 siguen correspondiendo al entorno anterior. Consulta la [guía del propietario](auditoria/f12-6a-lanzador-local-personalizaciones/guia-pruebas-propietario.md) y el [informe F12.6A](auditoria/f12-6a-lanzador-local-personalizaciones/resumen.md).

## Inicio rápido

Abre **scripts\actualizar-lumaes.bat** con doble clic en el Explorador de Windows. Elige **2** después de recibir cambios locales de Codex o Antigravity. Si ya compilaste el código actual, elige **1**.

La dirección es **https://127.0.0.1:3447/login**. Usa la ventana de Google Chrome que abre el menú. Cada apertura emplea un perfil separado y confía exclusivamente para la excepción local en la huella de la clave del certificado efímero. La comprobación del lanzador usa el certificado del contenedor como CA local para esa petición y verifica dirección, vigencia y formulario de acceso. No instales certificados ni aceptes advertencias manualmente. El certificado cambia al recrear la entrada.

## Requisitos

Docker Desktop iniciado con contenedores Linux, Docker Compose v2 reciente con soporte de !reset y !override, Node.js de Windows (probado con 26), Chrome, Windows PowerShell 5.1 y PowerShell 7. El BAT usa 5.1 como puente, con RemoteSigned limitado a ese proceso. Busca PowerShell 7 en la instalación estándar, PATH y el runtime instalado de Codex. Si falta, instala Microsoft PowerShell 7 desde Microsoft Store cuando lo autorices. No se instalan programas ni se modifican las políticas globales.

## Acceso

En un editor de texto privado abre **D:\Desarrollo\LumaesManager\.local\lumaui102\admin.private.json**. Usa el valor de **login** como usuario y **password** como contraseña, sin las comillas. No compartas el archivo, no copies su contenido en chats o registros y no lo subas a Git. Cierra el editor después de usarlo. Si nunca se creó el perfil, confirma la inicialización de testing al iniciar o usa la opción 4. Si ya hay una cuenta pero se perdió el archivo, recupera la copia privada original. No cambies la contraseña en el JSON ni borres volúmenes.

## Menú

|Opción|Qué hace|
|---|---|
|1|Inicia o reutiliza servicios, comprueba HTTPS y abre Chrome. Solo compila si falta la imagen. No regenera perfiles en cada arranque.|
|2|Compila el árbol local actual con caché de Docker, incluso cambios sin commit. Renueva la entrada, aplica migraciones pendientes de testing, verifica Prisma y actualiza los servicios sin eliminar volúmenes. Abre Chrome con perfil nuevo.|
|3|Abre otra ventana de Chrome si los servicios y el login ya están disponibles.|
|4|Permite elegir **Normal** (54 órdenes), **Vacío** (sin ventas de contrato) o **Excepciones** (avisos pendientes, fallidos y errores). **4** regresa. Solo se aplica al escribir SI. El perfil vigente se reutiliza si sigue válido. Cambiarlo abre otra generación y conserva las anteriores. Recarga la vista.|
|5|Muestra estado de los contenedores, perfil, PowerShell y comprobación HTTPS. OAuth ficticio tiene comprobación de proceso, sin healthcheck propio.|
|6|Resume registros por fecha UTC, servicio y categoría reconocida. Revisa hasta 80 líneas por servicio sin mostrar cuerpos, contraseñas ni trazas completas.|
|7|Compila y prueba en lumareg102, separado de lumaui102. Verifica migraciones, servicios, tipos, lint, Vitest, escenarios y contrato con Chromium. Puede tardar varios minutos. Si la regresión está en uso se detiene la operación. Con accesos recientes, espera a que venza la ventana de F04 (hasta cinco minutos) sin alterar los contadores.|
|8|Detiene solo la aplicación de testing y su entrada efímera. Conserva los datos.|
|0|Sale del menú y deja los servicios como estén.|

## Recorrido visual

Con el perfil normal, prueba las fuentes **Contrato de prueba** y **Laboratorio** tanto en Inicio como en Pedidos. Abre una orden de cada fuente. En el detalle de contrato prueba la orden 9007199254740993123 para ver variantes, cantidades y envío. Continúa con Productos y personalización, reglas, Laboratorio, Integración Mercado Libre y Monitoreo. Cambia el tema de sistema a oscuro y luego a claro. Termina con Cerrar sesión. Las fuentes históricas no desaparecen al elegir Vacío. Las alertas de cobertura pueden estar presentes en datos normales.

## Si algo falla

- Docker detenido o Compose ausente. Inicia Docker Desktop y espera a que esté listo. Elige 5 y vuelve a intentar.
- Puerto 3447 ocupado. Revisa qué servicio lo usa. El BAT no detiene procesos ajenos. No uses el puerto 3000 del entorno habitual.
- Fallo de compilación, migración o salud. Revisa 5 y 6. Comprueba espacio, acceso a registros de paquetes, PostgreSQL, Redis, API y web. Corrige el problema antes de repetir 2. No borres la base.
- Si falta private.env u override.yaml en una instalación existente, recupera la configuración original. No uses el .env habitual. Ante un corte de seguridad conserva el bloqueo y consulta al responsable.
- Si el certificado venció o cambió, cierra la ventana anterior y usa 1. Si una política corporativa impide el acceso con huella, no desactives TLS. Como alternativa técnica desde PowerShell 7, usa ./scripts/frontend-testing.ps1 check -Data normal con el entorno activo y el nombre del perfil actual. Es una prueba de Chromium aislado, no una sesión interactiva.
- Si expiró la conexión ficticia, elige 4 y vuelve a confirmar el perfil. Si expiró solo la sesión, vuelve a entrar. La comprobación de login de inicio acredita disponibilidad del formulario, no la contraseña.
- Si la prueba Chromium de la opción 7 indica que caducó la conexión de **regresión**, verifica el perfil guardado en .local/lumareg102/profile. Para renovarlo con el perfil de excepciones, ejecuta en PowerShell 7 desde la raíz los comandos siguientes solamente si decides sustituir la generación visible de regresión. Las generaciones anteriores se conservan. El perfil de la aplicación visual no se modifica.

~~~powershell
./scripts/frontend-testing.ps1 start -Regression
./scripts/frontend-testing.ps1 seed -Data exceptions -Regression
./scripts/frontend-testing.ps1 stop -Regression
~~~

- En consola, --start y --update comprueban sin abrir Chrome. --status consulta, --stop detiene y --verify ejecuta la validación completa. La ventana del menú permanece disponible después de un error.

Se usa exclusivamente testing privado con integración real y automatizaciones comerciales deshabilitadas. El BAT anterior se conserva localmente en .local\actualizar-lumaes-anterior.bat solo como referencia. No lo ejecutes.