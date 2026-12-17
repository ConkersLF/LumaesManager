# F12.6.1 · escenarios fallo recuperacion

| Caso | Evidencia y resultado |
|---|---|
|A|Restauración independiente y lectura administrativa correctas|
|B|Anillo ausente rechazado por el verificador. readMessage sin claves devolvió undefined, sin contenido|
|C|Una clave de contenido aleatoria produjo rechazo del sello y error al descifrar el mensaje restaurado|
|D|La alteración de un carácter del sobre en memoria provocó error de integridad|
|E|El verificador de autorización rechazó una generación diferente|
|F|Rechazó otro binding con la generación original. El control positivo pasó|
|G|Copia truncada al 80 % rechazada por pg_restore. Cero tablas residuales en audit_corrupt|
|H|Se cerró la sesión tras cargar pre-data de pg_restore dentro de BEGIN sin COMMIT. Existían 49 tablas dentro de la transacción y cero al reconectar a audit_interrupt|
|I|El verificador rechazó modos 000 y 0644. El control 0400 pasó|
|J|El inicializador rechazó directorio vacío con sello de la instalación existente. No creó archivos|

Se emplearon copias efímeras en memoria, dos bases exclusivas y funciones reales sobre registros recuperados. Ningún servicio persistente consumió la copia dañada. La primera sonda B esperaba excepción. Se corrigió para exigir exactamente undefined conforme al contrato y se repitió el conjunto B–F. En H se repitió la interrupción con la sección completa para confirmar el número de tablas antes de desconectar.

J depende de conservar marcadores. El BAT exige los volúmenes y el sello de instalaciones existentes. El inicializador aislado carece de consulta a la base si faltaran simultáneamente anillo y sello. Ante pérdida de metadatos se debe detener la operación y recuperar el conjunto original.

