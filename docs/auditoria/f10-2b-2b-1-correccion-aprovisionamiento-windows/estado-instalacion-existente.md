# F10.2B.2B.1 · Estado de la instalación existente

La inspección encontró únicamente lumaescommercial-postgres-1 en ejecución y healthy. El 5432/tcp es interno. docker port no anunció publicación. Redes presentes data, inbox y paneldb. Volúmenes pgdata, pgkey, rediskey, admin, webkey, proxykey, apikey, receiverkey y tunnelkey. Redis no se arrancó. Se comprobó su ACL estática frente a la clave correspondiente.

Se validó installation de versión 1 con enlace coherente entre los cinco archivos de configuración y PostgreSQL. La huella del esquema corresponde a schema.sql más guard.sql. Las siete tablas comerciales pertenecen a commercial_ddl. Están presentes el disparador de cambios y el índice de control de abuso. Los cinco roles de servicio iniciaron conexiones de solo lectura. Se comprobaron atributos administrativos y permisos seleccionados de acceso mínimo.

El aprovisionamiento inicial, los certificados, el alta local de OWNER y los dos trabajos SQL finalizaron antes del error según el orden del script y el estado persistido. No se dedujeron tiempos ni se usaron credenciales del propietario. Esta base independiente no contiene las 18 migraciones del monorepo. Esas migraciones se validan en la regresión aislada.
