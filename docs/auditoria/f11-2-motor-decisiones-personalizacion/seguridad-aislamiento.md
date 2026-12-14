# Aislamiento y cierre

El proyecto anterior lumaaudit120 estaba detenido y contenía datos de ensayos previos. Se reutilizó su imagen de once migraciones, sin abrir sus bases ni reutilizar sus volúmenes. Se preparó un único proyecto independiente lumaaudit121 a partir del perfil privado de auditoría, verificando colisiones, directorio de origen, etiquetas de recursos, entorno testing, simulación, ML_MODE deshabilitado y ausencia de puertos publicados.

Redes internas private 10.247.121.0/26, backend 10.247.121.64/26 y simulator 10.247.121.128/26. Volúmenes lumaaudit121_testpg y lumaaudit121_testredis. Bases lumaes_test y lumaes_fresh en el mismo PostgreSQL. Imágenes locales para aplicación, dependencias y navegador. Tareas temporales de migración, pruebas y comprobación HTTP con datos sintéticos. No se publicaron servicios ni se modificaron los perfiles habituales. Se conservaron imágenes, volúmenes y contenedores detenidos.

Se solicitó parada mediante Compose con 30 segundos de gracia. Se verificaron estado exited y OOMKilled falso en los siete contenedores. Ninguno quedó ejecutándose.

| Servicios | Salida | Interpretación |
|---|---|---|
| PostgreSQL, Redis, Worker | 0 | Cierre normal |
| Web, API, WireMock | 143 | Terminación por señal SIGTERM. No certifica vaciado interno completo |
| oauthfake | 137 | Terminación forzada tras la espera. No se acredita cierre ordenado |

La incidencia del simulador debe revisarse por separado. No se alteró el servicio para ocultar el código de salida. El ZIP excluye cuentas, cookies, archivos de entorno, imágenes Docker, bases, volcados y trazas en bruto. La documentación pública del proveedor se consultó sin conectarse a endpoints de negocio.
