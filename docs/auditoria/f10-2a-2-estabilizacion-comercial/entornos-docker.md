# Inventario de auditoría

La referencia anterior tenía 36 proyectos y 210 contenedores. Se preservaron lumaui102 con su acceso local y lumareg102 detenido. La prueba SQL, la revocación, los fallos de procesos y la segmentación exigían una composición aislada. Se usó sólo lumaaudit119. El lanzador y sus perfiles normales se conservan.

| Red interna | Subred | Servicios observados |
|---|---|---|
| private | 10.247.119.0/26 | web, oauthfake, api |
| backend | 10.247.119.64/26 | postgres, redis, api, worker |
| simulator | 10.247.119.128/26 | wiremock, api, worker |

Siete contenedores de servicio, tareas transitorias de compilación, migración, pruebas y Chromium, tres imágenes locales de aplicación, dependencias y navegador. Dos volúmenes lumaaudit119_testpg y lumaaudit119_testredis. Sin puertos publicados. La base lumaes_test registró diez migraciones terminadas. Se conservaron volúmenes, imágenes y caché. No reutilizar estos datos para una vinculación.

scripts/frontend-testing.ps1 acepta -Audit exclusivamente con -Regression y proyecto fijo. Antes de init se rechazan colisiones de recursos y rangos. Se revisan proyecto, directorio de procedencia, etiquetas de volúmenes, servicios, ambiente, base, redes y ausencia de puertos publicados. No permite abrir Edge en este perfil. Para repetir en un entorno nuevo usar las acciones init, build, start, test, scenarios, seed, check, monitor y stop con ambos indicadores. En uno existente comenzar con status y verificar propiedad y cuota loginwindow. No volver a inicializar ni sembrar un entorno ocupado. Las operaciones se limitan al proyecto de ensayo.

Tras compose stop los siete servicios quedaron detenidos. oauthfake registró salida 137 durante la parada. No se acredita cierre ordenado de ese simulador.
