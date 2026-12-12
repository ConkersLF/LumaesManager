# F02 · Diagnóstico de BullMQ

## R1 confirmado

La primera ejecución de la copia inicial reprodujo el fallo de v05 en tests/integration/diagnostics.test.ts, caso «procesa ok con el presupuesto previsto». Hubo 48 éxitos y un fallo. El estado ya era completed, pero la API entregó 0 donde el contrato de la prueba exigía 1.

La reproducción controlada usó BullMQ 5.81.6 y Redis real. En la copia desechable se extrajo la secuencia original de Diagnostics.job y SimulationInbox.result a una función de lectura con esta semántica:

~~~ts
const job = await load();
if (!job) return;
return { name: job.name, state: await job.getState(),
         attempts: job.attemptsMade, outcome: job.returnvalue };
~~~

apps/api/test/read-job.test.ts encola con worker detenido (autorun false). El primer load obtiene un Job con cero intentos. Antes de entregarlo al lector, inicia el worker y espera el evento completed. Una carga independiente exige un intento y el resultado esperado. La barrera devuelve entonces el objeto original. No intervienen pausas ni supuestos sobre la velocidad de Redis.

| Caso controlado | Lectura antigua | Referencia fresca | Lectura corregida |
|---|---|---|---|
| probe | completed, 0, null | 1, processed=true | completed, 1, processed=true |
| sale | completed, 0, null | 1, status=standard | completed, 1, status=standard |
| remove tras completar | objeto unknown con 0 | ausente | ausente |

Fallaron los tres casos previos (cinco aserciones). La venta de la barrera utiliza un procesador sintético con resultado conocido. El experimento de ciclos sí ejecuta processSale. La cuarta prueba fuerza active → completed entre las dos consultas de estado para comprobar que no se publique el resultado prematuramente.

## Interpretación

getState consulta el estado en Redis sin actualizar automáticamente los campos hidratados del Job. El orden de evaluación original permitía combinar dos momentos. La evidencia demuestra la causa suficiente y reproduce el síntoma de v05. No permite reconstruir la secuencia temporal exacta de aquella ejecución histórica.

El lector nuevo consulta estado, vuelve a hidratar y confirma estado. Si observa cambio responde unknown y resultado nulo, de modo que el consumidor sigue consultando dentro de su presupuesto existente. Si detecta ausencia devuelve undefined y los controladores responden 404. El resultado solo se revela para completed. La terminación exige marca finishedOn. El contador en una transición es informativo.

Esta comprobación acotada añade lecturas a Redis. No constituye una transacción ni excluye una sustitución indistinguible del trabajo entre lecturas. Tampoco evita que la retención elimine un trabajo después de responder. No usar la consulta como registro durable de efectos comerciales.
