# F12.2 · seguridad aislamiento

Se verificaron siete contenedores detenidos en lumaaudit126 con datos anteriores. Se utilizó únicamente lumaaudit127 en esta actividad, con PostgreSQL, Redis, Worker, API, Web, WireMock y oauthfake. Las redes private, backend y simulator de este proyecto fueron internas. No hubo enlaces de puertos al host. Se conservaron los volúmenes lumaaudit127_testpg y lumaaudit127_testredis junto con imágenes locales de aplicación, dependencias y navegador.

Se detuvieron los siete servicios. PostgreSQL, Redis, Worker y oauthfake finalizaron con código 0. API, Web y WireMock finalizaron con 143 durante la parada solicitada. Ninguno terminó por falta de memoria. Las verificaciones finales de build, suite, laboratorio y navegador finalizaron correctamente.

El entorno fue testing con ML_MODE deshabilitado y market_disabled presente. No hubo operaciones comerciales reales ni descarga de archivos. Sin cambios a DNS, Guacamole, rem.lumaes.store, lumaes-manager, lumaui102 o lumareg102. No se ejecutaron limpiezas globales. El ZIP se limita a los 28 documentos.

