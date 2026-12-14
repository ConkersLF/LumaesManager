# Seguridad de la revisión

La base efectiva ya contenía los cambios funcionales. Se enumeraron los 98 archivos que difieren del quinto checkpoint, se revisaron por formato y se verificó el alcance de los cuatro documentos del nuevo commit. Escaneo local de patrones de claves privadas, credenciales OAuth, verificadores, cookies literales, credenciales de infraestructura, URL con contraseña, correo y tokens de proveedor. No aparecieron valores efectivos que deban retirarse. Se inspeccionaron visualmente las cuatro referencias PNG de entrada con datos de ejemplo. Los HTML son referencias históricas, no recursos que se ejecuten para validar la aplicación.

## Separación de información privada

- El BAT delega en PowerShell. La cuenta ficticia se genera localmente y permanece en .local. Las variables de entorno propias de cada ensayo se crean en tiempo de ejecución. No se copiaron ni imprimieron valores de la cuenta del propietario.
- El par de identidad para la proyección y el archivo de corte están fuera del árbol. La API monta el estado en lectura. F04 valida usuario habilitado, rol y negocio. El BFF no reenvía selectores de identidad ni entrega datos completos de Prisma.
- La entrada TLS usa una clave efímera en el contenedor, destino web fijo y cookie host-only segura. La excepción de confianza de Edge se acota al perfil de prueba y la huella. El cliente Node verifica el certificado y la IP. No se cambia la confianza global.
- .env.example es la plantilla versionada. Se confirmó la exclusión de .local, su archivo de acceso y la copia local anterior del BAT. Permanecen excluidos los ZIP de intercambio, copias privadas, registros crudos, claves, bases, dependencias, cachés, binarios de construcción y capturas redundantes de entrega. Las referencias HTML y PNG aprobadas, especificaciones e informes v01 a v10 se conservan. No hizo falta cambiar .gitignore.

El examen de patrones no garantiza ausencia universal de secretos en la historia completa. No se enviaron archivos para análisis externo. Las capturas generadas para el informe usan la composición independiente, sin formularios de inicio rellenados ni valores de sesión.
