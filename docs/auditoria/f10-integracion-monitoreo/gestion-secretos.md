# Material criptográfico

secrets(dir) carga archivos independientes client, pkce y vault de 32 bytes, exige permisos privados y rechaza material repetido. La clave de cliente se representa en base64url para el contrato ficticio. Los servidores del ensayo generan claves TLS en directorio privado efímero. Las bases y Redis usan valores propios de Compose fuera de Git, con identidades administrativas sintéticas. Nunca usar este formato de laboratorio para importar automáticamente secretos reales.

Para operar, aprovisionar mediante gestor externo por propósito y rol. Montar de solo lectura versiones identificadas y auditar cada acceso. Separar cliente OAuth, PKCE, anillo de custodia, sesión, bases, Redis, TLS y control de activación. Rotar la clave de escritura, mantener lectura de versiones antiguas solo durante recifrado, verificar muestreo y cobertura, retirar después de validar restauración. Coordinar cambio del cliente con el proveedor. Rotar TLS y autenticación de infraestructura por separado.

Ante pérdida o exposición detener operaciones, revocar versiones, evaluar notificación y volver a autorizar si falta material fiable. Mantener copia cifrada con custodios distintos de la base. Una copia antigua no demuestra vigencia del refresh. [Cuarentena](respaldo-recuperacion.md) obligatoria.
