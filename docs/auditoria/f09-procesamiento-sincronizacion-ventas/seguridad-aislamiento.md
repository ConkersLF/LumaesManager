# Evidencias de aislamiento

Se comprobó HEAD 9f33e53db97386dead646a129fdaddcac2ae6320 y se preservaron los informes F08.1 sin seguimiento. El código se probó en una copia de ese árbol con el cambio F09. Se utilizaron solo proyectos nuevos lumaf09a, lumaf09b, lumaf09c y lumaf09d, con recursos y secretos de laboratorio externos al árbol. Compose validó red interna, montajes de solo lectura del árbol, volúmenes propios, destinos de testing y ausencia de publicación de puertos. La imagen de actualización deriva de la compilación del ensayo con la misma migración final.

En el principal se inspeccionaron los siete contenedores, la red interna y la ausencia de ruta predeterminada IPv4 de API. APP_ENV=testing, ML_MODE=disabled, WireMock privado y OAuth ficticio. Las únicas solicitudes Marketplace se prepararon en memoria. Sin conexiones comerciales, cambios de DNS ni despliegue.

Se revisaron logs de servicios y pruebas y 295 claves Redis del espacio de simulación sin coincidencias sensibles de los patrones buscados. Se comprobó que el trabajo lleva únicamente dos UUID. Los controles son puntuales. No se incluyeron logs brutos, claves ni entornos en el informe.

Se conserva market_disabled. Los ámbitos nuevos son de contrato y testing, con identidad no actualizable por el rol de aplicación. No existe promoción de datos de prueba. Los registros del futuro ambiente real exigirán alta y almacenamiento autorizados independientes.
