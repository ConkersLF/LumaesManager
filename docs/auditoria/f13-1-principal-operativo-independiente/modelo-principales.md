# F13.1 · modelo principales

OperationalPrincipal representa sales-reader mediante un identificador fijo, verificador público Ed25519, revisión monotónica y administrador y fecha de registro. La ausencia del registro equivale a inactividad. El alta por sí sola no da acceso. La instancia UUID distingue intentos, sin autoridad propia. La clave privada nunca se persiste en estas tablas.

El registro requiere OWNER y una clave pública aprovisionada fuera del navegador. Rotar exige primero revocar cualquier concesión abierta y después registrar la nueva clave con la revisión actual. La revisión sube y la clave anterior deja de autenticar nuevas solicitudes. La deshabilitación operativa se expresa por ausencia de concesión utilizable.

