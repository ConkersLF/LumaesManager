# Gestión de claves

Generar con CSPRNG 32 bytes independientes por clave y otros 32 para PKCE. En testing VAULT_KEYS representa pares separados por coma de identificador qa seguido de dígitos y material hexadecimal mayúsculo separados por dos puntos. VAULT_ACTIVE elige la clave de escritura. VAULT_PKCE separa la derivación del secreto de cliente. Se rechazan entradas inválidas, duplicadas, sin clave activa o coincidentes con PKCE. No imprimir variables ni docker inspect completo.

## Rotación controlada

1. Pausar renovadores y nuevas altas. Conciliar intentos en curso. Agregar la clave nueva con ID nuevo a todos los lectores conservando las antiguas. Validar acceso en una réplica de prueba.
2. Cambiar VAULT_ACTIVE en todos los escritores de forma coordinada. Ejecutar node apps/api/dist/renew.js rotate dentro de un servicio autorizado de testing. Selecciona claves distintas a la activa sin intento en curso, autentica ambos sobres y reemplaza el par con comparación de versión y clave. Cada fila y su evento se confirman juntos.
3. Si se interrumpe, conservar todas las claves y repetir. Las filas ya recifradas no se seleccionan. Verificar agrupación por kid y revisar rotation_failed. Las claves usadas por intentos pendientes deben seguir disponibles. Una renovación bloqueada por error criptográfico no se reactiva automáticamente.
4. Retirar claves antiguas del servicio solo cuando no existan dependencias. Mantener recuperación separada para copias históricas según retención.

## Recuperación propuesta

En una futura operación usar KMS o HSM con identidades de servicio, permisos mínimos y auditoría. Respaldar versiones envueltas con otra clave en una ubicación independiente de PostgreSQL y acceso dual. Conservar catálogo de IDs y fechas sin material en claro. Ensayar restauración aislada sin salida de red, validar tags y conciliación de versiones antes de habilitar uso. Si falta material, bloquear y reautorizar. En F06 solo se utilizaron claves de pruebas fuera del repositorio. No se desplegó KMS.
