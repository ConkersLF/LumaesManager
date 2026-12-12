# Controles de seguridad

## Antes y después

F01 describió un adaptador restringido a WireMock. F02 estabilizó la lectura de BullMQ y F02.2 verificó el árbol, pero dejó pendiente proteger mejor el contexto Docker. La web decidía por APP_ENV, la API comprobaba por separado la URL y el ambiente, y el worker activaba la base según la presencia de una URL. El alias de base, nombre de base, cola y credenciales de servicio tenían la misma forma en desarrollo y testing. El aislamiento dependía principalmente del proyecto Compose.

El paquete config ahora calcula capacidades y valida la identidad del ambiente y los destinos. La lista de claves reconocidas de integración evita activar alternativas por errores de configuración. Se rechazan claves desconocidas de los espacios ML_, MELI_, MERCADOLIBRE_, SIM_, LAB_, LUMAES_, RESOURCE_, APP_ENV, REDIS_ y DATABASE_. El entorno general del sistema y del framework no se somete a una lista cerrada. Los archivos administrados por los lanzadores sí usan una lista cerrada.

## Barreras

1. **API.** Antes de registrar controladores, readConfig valida los recursos. Si hay simulación se exige la clave local. Las rutas /lab y /api/v1/lab solo se registran con la capacidad efectiva. Las mutaciones de LabController validan la operación y la clave interna. El reinicio exige además confirmación explícita y alcance. Se preserva la exclusión local entre corrida y reset.
2. **Web.** isLabAuthorizedEnv consulta labEnabled. Las páginas de pedidos, detalle, productos y laboratorio aplican el control en servidor. Los ocho archivos de rutas del BFF cubren nueve combinaciones de método y ruta. Se conserva la validación de origen existente. La URL de la API es fija y las solicitudes rechazan redirecciones. Sin autorización el BFF devuelve 404.
3. **Adaptador y CLI.** El módulo simulado consulta la política compartida antes de formar su URL. El identificador de corrida es restringido. La CLI comprueba lab o reset antes de usar la administración ficticia. El worker no puede ejecutar sale sin capacidad de simulación y acceso local a datos. No existen adaptadores reales.
4. **Trabajos.** Se conserva el nombre lógico lumaes-diagnostics. El prefijo BullMQ tiene forma lumaes-{ambiente}-{sim|off}. Todo trabajo nuevo lleva scope. El worker compara el valor exacto antes de procesar. Las colas con prefijo distinto no se consumen y una carga sin marca o con marca ajena se rechaza. Se mantienen la barrera de lectura de F02, el presupuesto de intentos y las reservas de contacto existentes.
5. **Persistencia.** databaseUrl exige el destino canónico y el rol de cada operación. El comando de migración del paquete valida la URL antes de invocar Prisma. La semilla usa el mismo validador. Las pruebas de base, diagnóstico y lectura de cola requieren testing. La suite HTTP comprueba además el ambiente publicado por readiness antes de encolar.
6. **Red.** Los servicios del ensayo se ejecutaron en red interna sin puertos de host. El valor disabled nunca concede escrituras remotas. Se distingue el envío simulado de una autorización de mensajería real.

No se incluyeron valores privados. La marca de ambiente y el prefijo de credenciales no sustituyen la separación física de redes, permisos y secretos. Los controles asumen que no se manipula el host, las imágenes ni el DNS interno.
