# F13.1 · resultados pruebas

Vitest final del código funcional en Node 24 con ejecución secuencial de archivos. Resultado 737/737 en 40 archivos, 129.64 s internos y código 0. Incluye las 724 existentes, 172 de flujo privado y 13 nuevas en operational.test.ts. Sin sumar suites parciales. TypeScript y lint pasaron en la misma fase. La instalación offline usó pnpm 10.34.9 con --frozen-lockfile y --strict-peer-dependencies. La construcción generó Prisma y compiló web, API, contratos y worker.

Se contabilizaron 79 escenarios PASS. Pasaron autenticación, OAuth, custodia, inbox durable, mensajería privada, respuestas, producción y regresión de BFF. La comprobación F12 con 60 ventas confirmó lectura y 413 al exceder el límite. Chromium probó las vistas históricas en 60 combinaciones con 52 solicitudes administrativas y cero errores. El ensayo adicional de F13.1 sobre PostgreSQL no se cuenta como casos Vitest.

## Registro de ejecución

Fase, salida y segundos de reloj en el orden ejecutado. La segunda compilación incorporó el identificador SQL corregido antes de la suite final.

```text
init 0 2.4252774
build 0 109.3743134
database 0 7.4084829
upgrade 0 17.5632003
migrations 0 6.7824987
services 0 14.425389
seed 0 5.9776589
bff 0 4.4279271
visual 0 34.7640434
f12 0 8.3032329
probe 0 4.2588014
compile 0 28.7383789
services 0 16.5699307
test 0 150.8036148
scenarios 0 7.7256355
stop 0 3.0969246
```

Para reproducir en un bloque 138 libre y desechable, ejecutar con PowerShell 7 scripts/audit-f12.ps1 por fase con -SubnetId 138 -Development. Iniciar con init, build, database, upgrade, migrations, services, seed, bff, visual, f12 y probe. Instalar scripts/f131-extension.ps1 una sola vez. Ejecutar scripts/f131-proof.ps1 -Setup para aprovisionar el control Linux, y sin -Setup para repetir. El controlador espera la ventana de acceso y detiene temporalmente Redis y web. Ejecutar test y scenarios sin solaparlos con la prueba operativa. Al cerrar usar stop y conservar los volúmenes. No reutilizar los recursos ya ocupados por este ensayo.


Validación complementaria de v15 a v18 con Chromium en la imagen de navegador de 138 contra la aplicación recompilada. Se abrieron bandeja, editor, aprobación y producción tras autenticación. Cuatro vistas correctas y 20 llamadas administrativas con respuesta 200. Sin aceptación visual humana exhaustiva.
