# Secuencia del ensayo

~~~mermaid
sequenceDiagram
  participant B as Navegador
  participant W as Web
  participant A as API F04
  participant R as Redis
  participant P as Proveedor ficticio
  B->>W: POST start mismo origen
  W->>A: Cookie Strict y acción interna
  A->>R: Crear solicitud con TTL y NX
  A-->>B: URL ficticia con state y challenge
  B->>P: GET authorization y confirmar prueba
  P-->>B: 303 a callback fijo
  B->>W: GET callback sin depender de sesión
  W-->>B: Documento estático con nonce CSP
  B->>W: POST del mismo origen con sesión Strict
  W->>A: Parámetros originales y sesión
  A->>R: Validar asociación y consumir en Lua
  A->>P: POST token con verificador
  P-->>A: Grant sintético
  A->>A: Revalidar sesión y descartar grant
  A-->>B: Resultado saneado
~~~

El navegador autenticado en http://web:3000 inicia POST /auth/mercadolibre/start con cuerpo textual start. No se aceptan opciones del operador. El runner navega a la URL obtenida. Se envían response_type=code, client_id, redirect_uri, state, code_challenge y code_challenge_method=S256. No se solicita scope. La simulación de denegación devuelve error=access_denied en lugar de code.

El intercambio en /oauth/token emplea application/x-www-form-urlencoded y Accept application/json. Incluye grant_type=authorization_code, client_id, client_secret, code, redirect_uri y code_verifier. Un solo intento con límite de 1500 ms. 400 y 401 se clasifican como rechazo. Redirección, 429, 500, desconexión, demora o contenido inválido dejan resultado incierto. Iniciar otra autorización tras revisar el motivo.
