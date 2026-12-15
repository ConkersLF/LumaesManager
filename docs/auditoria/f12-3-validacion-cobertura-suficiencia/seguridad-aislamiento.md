# F12.3 · seguridad aislamiento

Se confirmó que lumaaudit127 conservaba siete servicios detenidos de una ejecución previa. Se creó una única composición nueva lumaaudit128 con redes internas private, backend y simulator. No se publicaron puertos. Se conservaron las imágenes de aplicación, dependencias y navegador y los volúmenes lumaaudit128_testpg y lumaaudit128_testredis.

La parada solicitada dejó siete contenedores detenidos. API, Web y WireMock terminaron con 143. PostgreSQL, Redis, Worker y oauthfake terminaron con 0. Ninguno fue terminado por falta de memoria. Las validaciones finales de compilación, suite, escenarios, BFF y navegador finalizaron con 0.

Se emplearon APP_ENV=testing, ML_MODE=disabled y datos sintéticos. No se intervinieron servicios habituales, DNS, Guacamole, rem.lumaes.store, lumaes-manager, lumaui102 o lumareg102. No hubo limpieza global, consultas comerciales ni envíos reales. No se instalaron claves permanentes ni se incluyeron trazas privadas en el ZIP.

