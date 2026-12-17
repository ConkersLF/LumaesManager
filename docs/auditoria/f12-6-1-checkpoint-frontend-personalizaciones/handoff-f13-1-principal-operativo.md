# F12.6.1 · handoff f13 1 principal operativo

Propuesta para revisión. El login OWNER, la cookie y el binding del perfil local sirven al administrador interactivo. Un worker permanente necesita una identidad operativa explícita que pueda trabajar sin tomar prestada la sesión administrativa.

1. Definir una concesión durable con negocio, vendedor, conexión, generación, acciones mínimas, vigencia, estado y versión. Separar al administrador que concede del ejecutor. Auditar concesión y revocación sin material secreto.
2. Resolver el ámbito desde almacenamiento autoritativo al reservar y antes de producir un efecto. Denegar generación anterior, vendedor ajeno, permisos incompatibles, expiración, revocación, interruptor cerrado o imposibilidad de verificar. Evitar que la cola sea fuente de autoridad.
3. Probar en privado cierre de sesión, expiración, revocación con trabajo en curso, cambio de generación, duplicados y competencia entre dos consumidores. Exigir que una decisión incierta quede en revisión y que ningún recibo histórico autorice otra emisión.
4. Mantener las capacidades comerciales cerradas. Antes de implementar, aprobar el contrato, las responsabilidades de API y worker y la matriz de pruebas. Ninguna concesión fue creada durante esta auditoría.

