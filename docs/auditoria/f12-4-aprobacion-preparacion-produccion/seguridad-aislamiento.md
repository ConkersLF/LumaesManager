# F12.4 · seguridad aislamiento

Se verificó que los siete servicios anteriores de lumaaudit128 estaban detenidos. Para evitar reutilizar datos de pruebas se creó solo lumaaudit129 con redes internas private, backend y simulator, sin puertos publicados. Se conservaron las imágenes de aplicación, dependencias y navegador y los volúmenes lumaaudit129_testpg y lumaaudit129_testredis.

La parada solicitada dejó siete servicios detenidos. Web, API y WireMock finalizaron con 143. PostgreSQL, Redis, Worker y oauthfake finalizaron con 0. Ninguno terminó por agotamiento de memoria. Las verificaciones finales de build, suite, laboratorio, BFF y navegador devolvieron 0.

Entorno testing, ML_MODE deshabilitado y market_disabled conservado. No se intervinieron lumaes-manager, lumaui102, lumareg102, Guacamole, rem.lumaes.store ni DNS. No hubo limpieza global, contactos reales, comandos físicos o integración LightBurn. El intercambio contiene solo documentación saneada.

