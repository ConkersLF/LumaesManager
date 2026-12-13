# Cliente central

El discriminante de operación selecciona rutas fijas. Se rechazan destinos libres, identificadores no canónicos, tópicos ajenos y páginas fuera de rango. Bearer viaja solo en encabezado. El formulario OAuth pertenece a otra rama. Cada plan queda autorizado internamente y las redirecciones se rechazan. El registro controlado omite valores de credenciales y contenido privado.

Tiempo global de 2500 ms por defecto, configurable de 1 a 10000 ms. Cancelación externa y temporizador compartido entre intentos. Cuerpo de 1 MiB por defecto y máximo configurable de 2 MiB antes del parseo. El doble ya recibe el cuerpo en memoria. El transporte futuro deberá cortar el flujo durante la lectura y limitar descompresión.

|Resultado|Tratamiento|
|---|---|
|400|inválido, distinción de invalid_grant e invalid_client en OAuth|
|401 o vencimiento|programar revisión, sin repetir la consulta. Segundo 401 cercano a una renovación exige reautorizar|
|403 y 404|permiso insuficiente y ausencia respectivamente, sin inferir revocación|
|429 o 5xx|solo GET, hasta tres intentos totales, espera exponencial desde 25 ms con jitter y mínimo Retry-After válido dentro del presupuesto|
|3xx, formato inválido, exceso de bytes|fallo cerrado|
|timeout, cancelación o indisponibilidad|error tipado, sin reenvío ciego de OAuth|

Métricas por operación, UUID de correlación, intento, estado y duración. No se registran cuerpos ni encabezados. La cuota y latencia de cada operación real quedan por medir.
