# F12.1 · seguridad aislamiento

Se verificó lumaaudit125 detenido con datos de una auditoría previa. Se evitó reutilizar esa base. Solo se empleó lumaaudit126 con tres redes internas backend, private y simulator y cero puertos publicados. APP_ENV=testing, ML_MODE=disabled, commercial=false y automationAllowed=false. Ningún acceso al entorno del propietario para pruebas, credenciales reales o tráfico a endpoints comerciales.

Se adaptaron únicamente en el espacio de auditoría el número de proyecto y subred 119 a 126 de scripts/frontend-testing.ps1 y compose.audit.yaml. Los contenedores de aplicación, deps y navegador indican 1,75 GB, 1,62 GB y 2,81 GB de imágenes con capas compartidas. Los volúmenes testpg de 104,4 MB y testredis de 1,417 MB permanecen conservados.

Tras stop con plazo de 30 s se verificaron los siete contenedores detenidos. PostgreSQL, Redis, Worker y OAuth ficticio salieron con 0. Web, API y WireMock con 143, compatible con SIGTERM sin acreditar vaciado interno exhaustivo. Ningún OOM ni 137. Sin limpieza global.
