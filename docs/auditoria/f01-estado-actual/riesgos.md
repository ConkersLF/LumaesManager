# Riesgos técnicos y operativos · F01

Las prioridades indican qué debe resolverse antes de cada apertura. Los riesgos de producción son prospectivos. No se observó un envío real.

## R1 · Alta · Lectura inconsistente de BullMQ

**Evidencia.** docs/ui-reference/v05-laboratorio-simulacion/entrega-frontend/resumen.md registra el fallo después de recrear contenedores y el segundo pase completo. En tests/integration/diagnostics.test.ts el caso ok espera completed con un intento. Hay 35 consultas como máximo, pausas de 150 ms y límite global de 8 s. Al encontrar el estado terminal se comprueba el contador inmediatamente. El fallo de igualdad es distinto del agotamiento de la espera.

**Hipótesis principal, sin reproducción en esta auditoría.** En apps/api/src/main.ts, Diagnostics.job obtiene un objeto con getJob(id), solicita después su estado con await job.getState() y devuelve attemptsMade del objeto original. Esta secuencia admite el siguiente intercalado.

| Tiempo | API | Worker |
|---|---|---|
| t0 | Lee el trabajo todavía con cero intentos finalizados | Inicia probe |
| t1 | Conserva el objeto en memoria | Finaliza el trabajo correcto |
| t2 | Consulta el estado ya completed y devuelve el contador anterior | Terminado |

La velocidad del probe, la latencia entre consultas y el arranque pueden cambiar la probabilidad. El informe histórico no demuestra causalidad. Si el desfase persiste al releer, investigar la versión instalada frente al lockfile, la semántica del contador en las transiciones y la identidad de cola, proceso y trabajo. Un worker ausente explicaría mejor un timeout. La retención bajo presión podría producir un trabajo ausente. Ninguno explica por sí solo el par observado.

**Alcance.** SimulationInbox.result repite el patrón con returnvalue. lab.mjs puede observar completed sin outcome actualizado y cortar una corrida antes de que LAB guarde el detalle. El fallo por sí solo no demuestra pérdida de avisos ni doble envío. Un futuro consumidor que decida reintentar por ausencia de resultado sí podría duplicar efectos.

**Experimento propuesto para testing aislado, sin ejecutar aquí**

1. Introducir una barrera de prueba entre la hidratación y la lectura de estado. Retener el worker hasta confirmar la primera lectura, liberar, esperar la finalización y continuar. Capturar solo identificador técnico, tiempos, estado, intentos y presencia de resultado. Repetir con sale.
2. Comparar la primera respuesta con una nueva carga del mismo id. Si ambas son incorrectas, contrastar con el evento terminal y la versión del paquete en la imagen.
3. Centralizar ambas consultas. Al observar estado terminal volver a cargar el trabajo, comprobar que sigue siendo el mismo y confirmar el estado estable. Ante transición o eliminación, devolver situación transitoria acotada o ausencia explícita. Para decisiones comerciales persistir el resultado de negocio de forma durable. Evitar basarse en el historial recortable de Redis.
4. Exigir una prueba que falle antes y pase después con la barrera. Ejecutar 100 ciclos por modo en arranque frío y caliente, también con concurrencia. Cero pares inconsistentes, ok/completed/1, retry/completed/2, fail/failed/3 y cada sale completada con resultado válido. Probar eliminación durante lectura. Conservar las aserciones estrictas. Ampliar pausas solo ocultaría la carrera.

## R2 · Crítica antes de recibir avisos · Dos escrituras sin recuperación

SimulationInbox.receive persiste y luego encola. Una caída intermedia deja fila sin trabajo. Una nueva entrega puede reparar el hueco si llega. IncomingEvent carece de estado, arrendamiento, intentos y próxima ejecución. Un jobId deja de proteger al retirarse el trabajo. Una repetición con distinto indicador diagnostic podría reutilizar un probe para una venta porque solo se comparan tema y recurso. La clave opcional tampoco protege entregas sin identificador estable.

Redis usa AOF everysec, volumen, 128 MB y noeviction. Existe una ventana de pérdida ante caída abrupta y las escrituras pueden fallar al agotar memoria. El pulso del worker y health/ready no acreditan avance de eventos. Separar diagnósticos, guardar intención y estado en PostgreSQL, recuperar pendientes, conciliar recursos y alertar por edad, memoria, fallos y falta de avance.

## R3 · Crítica antes de escribir · Contacto duplicado o bloqueado

AUTO protege la clave cuenta/corrida/venta con inserción única. Otra corrida o venta del mismo pack cambia la clave. Entre consultar pago, historial y elegibilidad y enviar puede cambiar el estado. Un cierre tras reservar deja uncertain incluso si el mensaje nunca salió. Un timeout después de aceptación tampoco distingue entrega. Una actualización fallida puede dejar la reserva incierta. Un resultado rejected o uncertain puede terminar como completed en BullMQ.

Definir la unidad comercial según conversación, pack, cuenta y propósito. Revalidar justo antes de enviar, bloquear ante incertidumbre, conciliar con historial y requerir decisión registrada si no hay evidencia. Separar métricas de transporte y de resultado comercial. No repetir automáticamente una escritura ambigua.

## R4 · Crítica antes de publicar · Acceso y aislamiento

- compose.yaml e infrastructure/docker/localhost.mjs enlazan web 3000, API 3001, PostgreSQL 5434 y Redis 6380 a loopback mediante un puente. compose.simulator.yaml añade 8085 hacia WireMock, incluida su administración. compose.testing.yaml elimina publicaciones cuando aplica al final. El puente participa en dos redes. No publicar ese conjunto ni tunelizarlo completo.
- Diagnostics y Swagger /docs y /docs-json no exigen usuario. LAB tiene lecturas abiertas. El BFF de Next agrega la clave interna al destino local. validateSameOrigin en apps/web/lib/bff-guards.ts compara host y acepta algunos pedidos sin Origin. El endpoint apps/web/app/api/lab/reset/route.ts permite solicitar reset global confirmado. Origen, CORS local y secreto entre servicios no distinguen operadores.
- Los límites running/resetting de LAB son locales al proceso. allOrders lee todas las proyecciones antes de paginar. Las cargas de guías consumen CPU y almacenamiento. Impedir abuso con cuotas, paginación en base, retención y entornos efímeros por sesión de demo.
- CFG, endpoint de SIM, redirect prohibido y red privada interna forman barreras complementarias. ESC usa el mismo endpoint incluso para escrituras directas. No aparece transporte para mensajes reales desde el laboratorio. La garantía depende de la integridad de imágenes, montajes, DNS y red. Excluir por construcción secretos y adaptadores reales del laboratorio, incluso después de añadir OAuth.

## R5 · Alta · Secretos, privacidad y permisos

.gitignore excluye ambientes locales. Compose inyecta variables de entorno. No se verificaron ACL, rotación, historial de secretos ni cifrado de respaldos. packages/shared/src/index.ts redacta campos concretos y Fastify protege autorización y cookies. No hay cobertura explícita de toda URL, códigos de callback, state, clave de laboratorio o tokens anidados. El registro de WireMock conserva hasta 2000 solicitudes y el detalle JSON puede incluir textos. Prohibir datos reales allí. Probar registros de borde, API, worker y errores con marcadores ficticios.

La migración foundation concede lectura, inserción, modificación y borrado sobre tablas centrales al rol de aplicación. API y worker simulado comparten acceso. Las migraciones de laboratorio acotan más los permisos. Separar roles por función y negocio, cifrar tokens con claves externas, restringir acceso a adjuntos y comprobar restauración y borrado conforme a una política acordada.

## R6 · Alta · Decisiones comerciales con información incompleta

SIM valida sku, unidades y variante pero Sale no exige listingId, consumido por AUTO. El JavaScript cargado dinámicamente reduce la cobertura de tipos. DET deriva pago del estado comercial, marca incompleto por escenario G y usa reloj fijo. Una cancelación tardía, un paquete mixto o una guía equivocada requieren pruebas con contratos representativos. El indicador de incertidumbre de DET depende de frame.uncertain además de existir un estado de contacto independiente. Probar su consistencia. Bloquear automatización ante identidad, regla, hora o permiso dudosos.

## R7 · Alta · Reproducibilidad

Los montajes de solo lectura suministran /adapter y /lab fuera del flujo normal de compilación. Un checkout del HEAD actual puede omitir archivos usados localmente. Exigir construcción limpia de la revisión acordada, validación de imports dinámicos, migraciones en base desechable y comparación de catálogo, contratos y pruebas antes de promover una imagen.

