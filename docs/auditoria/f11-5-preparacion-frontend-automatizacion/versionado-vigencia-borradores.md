# F11.5 · versionado vigencia borradores

El bloqueo transaccional por ámbito serializa revisión de reglas, edición y evaluación. Se comprueba expected contra head y se rechazan referencias históricas para escritura. El disparador anterior de DecisionTemplate invalida conservadoramente las decisiones del ámbito incluso cuando se agrega una plantilla inactiva. affected cuenta borradores vigentes antes de la inserción. La consulta histórica conserva motivo y versión pero oculta borradores obsoletos.

PrivateFlow vuelve a evaluar evidencia y versión y comprueba invalidated antes de SENDING. Se probó una carrera en beforeArm con dos ediciones equivalentes, una aceptada y otra rechazada, sin nuevo intento. Se compararon las claves y los estados conservados. Un cambio no puede revocar una transmisión ya efectuada. La política continúa impidiendo reenvíos automáticos ante UNCERTAIN. Sin regeneración masiva ni consumidor instalado.
