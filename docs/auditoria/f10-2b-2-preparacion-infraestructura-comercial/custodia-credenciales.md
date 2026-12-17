# F10.2B.2 · Custodia y recuperación

El canje y la renovación pertenecen al backend. F06 protege el par de tokens y coordina el cambio de versión. vault.test.ts cubre material ausente, clave incompatible, rotación y fallo tras consumo. F08 separa adaptador, credencial y transporte. Las restricciones de formato del aprovisionamiento privado requieren revisar compatibilidad antes de leer un secreto real. No truncar, normalizar ni forzar el secreto a la longitud de una clave simétrica.

Preferir gestor de secretos con control de acceso y auditoría o archivos privados afuera del repositorio montados mediante Compose secrets. Un archivo montado sigue necesitando cifrado y permisos en el host. Separar cliente OAuth, cifrado de tokens, PKCE, base, Redis y copias. No entregar material al proxy, web, receptor ni trabajadores. Verificar lectura sin imprimir valores y rechazar enlaces, permisos amplios, vacíos y versiones desconocidas.

Ante pérdida, detener canje y renovación. No crear claves de reemplazo sobre filas existentes. Restaurar en aislamiento el llavero de la versión correcta y probar descifrado autenticado sin salida de datos. Si no es recuperable, conservar evidencia y solicitar revocación y nueva autorización. Revalidar copia y rotación antes del primer uso.
