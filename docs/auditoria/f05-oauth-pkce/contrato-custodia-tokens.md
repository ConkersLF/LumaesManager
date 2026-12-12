# Frontera con F06

Grant y Custody.accept se definen en apps/api/src/oauth.ts. El receptor de testing comprueba ambiente e identidad y descarta el objeto. No hay alta de cuenta, activación, escritura en Prisma, entrega al navegador o renovación.

El cuerpo JSON está limitado, requiere exactamente access_token y refresh_token con marcadores ficticios independientes, token_type bearer, expires_in entero positivo hasta 86400 segundos, scope sintético read y user_id positivo seguro. Se añaden obtainedAt en milisegundos, expiresAt calculado como obtainedAt + expires_in × 1000, application y environment. El validador cerrado es exclusivo de la simulación. No representa todos los grants comerciales posibles.

F06 necesitará asociar negocio, operador y vendedor autorizado, validar permisos efectivos, cifrar con AEAD y contexto autenticado, separar y rotar claves versionadas, limitar accesos y persistir el par y vencimiento en una transacción. Serializar el refresh por cuenta con bloqueo y control de versión, renovar con margen y sustituir ambos tokens de forma atómica. Ante pérdida de respuesta, suspender uso, conciliar y solicitar reautorización si no se puede determinar la vigencia. Definir revocación, auditoría mínima y procedimientos de recuperación antes de habilitar cuentas.
