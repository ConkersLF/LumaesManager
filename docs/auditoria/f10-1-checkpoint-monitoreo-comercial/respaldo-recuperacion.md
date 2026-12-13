# Restauración sintética A → D

pg_dump -Fc por tubería hacia pg_restore --single-transaction --exit-on-error en PostgreSQL independiente. Comparación anterior a la cuarentena con scripts/fingerprint.sql. Mismo recuento y MD5 de filas ordenadas en ambos extremos. MD5 se usa para detectar diferencias accidentales.

|Tabla|Filas|Huella común|
|---|---:|---|
|SalesCursor|15|21dc19aea3316011f8040efd7524e102|
|SalesEffect|288|d22160409568d2d15873d5d31e9c5c72|
|SalesLine|189|be6bc7380fc202bccf864c606c0b6b3b|
|SalesNotice|495|eac33994d0236588c512bc337fe7b606|
|SalesOrder|184|3c209a2ec50472cc839983c87468b2c9|
|SalesShipment|1|ca10d39774ca453f0c2ed7ca38e92d51|

## Invalidación

Solo en D tras verificar lumaes_test, la restricción SQL y la habilitación de restauración en la sesión aislada se ejecutó quarantine-restore.sql. Sesiones sin revocar de 16 a 0. Cinco conexiones Market y una Fixture perdieron sus pares de credenciales reutilizables. Cambiaron las seis generaciones. Las 98 obligaciones pendientes o reservadas quedaron en REVIEW por restauración. Se conservaron 15 cursores.

## Recuperación acotada

Una primera sonda auxiliar se detuvo antes de la autorización por falta de una función de cálculo de huella. Se corrigió exclusivamente la sonda externa. Con autorización ficticia nueva y ámbito nuevo se consultó una sola orden seleccionada de F09 por transporte controlado, se obtuvo un efecto nuevo y se desvinculó. El original permaneció en REVIEW. No se recuperaron en bloque las 98 obligaciones. Antes de operar se requiere revisión individual, control de antigüedad y deduplicación tras reautorizar. Quedan pendientes política de respaldo, cifrado, retención y objetivos de recuperación reales.
