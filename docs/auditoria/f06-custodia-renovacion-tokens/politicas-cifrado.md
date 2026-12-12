# Cifrado y límites

Node crypto emplea AES-256-GCM con 32 bytes de clave, IV aleatorio independiente de 96 bits por sobre y tag de 128 bits. El formato v1.IV.cuerpo.tag usa Base64URL canónico. La unicidad de IV es probabilística. Antes de operar a escala fijar presupuesto de operaciones por clave y rotarla antes de alcanzarlo.

Los datos autenticados serializan en orden versión de formato, clave, propósito access o refresh, UUID de conexión, negocio, actor, vendedor, cliente, ambiente, naturaleza, proveedor, versión de credenciales, generación, alcance y expiración. Cambiar una parte invalida la autenticación. Ambos sobres deben abrirse antes de renovar o recifrar. La integridad no protege por sí sola frente a restauración íntegra de filas antiguas.

El descifrado queda en funciones privadas del módulo servidor. Solo se abren valores en memoria para renovación o recifrado. La memoria administrada de JavaScript no garantiza borrado inmediato. Deshabilitar volcados y capturas de cuerpos en cualquier despliegue. La desvinculación borra los sobres de la fila actual. No destruye retrospectivamente WAL ni respaldos cifrados.
