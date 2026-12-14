# Barrera de duplicación

Se conserva ownerKey de F11.2, derivada de negocio, proveedor, ambiente, sitio, vendedor y propósito. No incluye generación, versión de plantilla ni huella del texto. El mecanismo protege simultáneamente grupo, conversación y órdenes individuales con claves de SendKey. No basta cambiar el texto, obtener otro Job ID o reautorizar la conexión.

La transacción serializa por ámbito y después por titular. Si una clave ya existe falla de manera conservadora. La restricción primaria impide insertar dos veces una clave aun con competencia entre participantes. Los reintentos del mismo grupo ya registrado devuelven el estado existente e incrementan un contador. El cambio de generación no abre acceso a la auditoría de la anterior. Una solicitud previa requiere conciliación explícita.

La fase no libera las claves tras rechazos, cancelaciones o resultados inciertos. Es deliberadamente restrictiva. No se implementó una segunda transmisión ni una excepción desde la interfaz. Los ensayos finitos no constituyen una garantía de exactamente una entrega externa.
