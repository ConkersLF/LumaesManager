# F10.2B.2 · Matriz de acceso

|Host y ruta|Política futura|
|---|---|
manager, panel y SSR|Access con MFA, sesión propia OWNER comprobada en servidor, sin caché
manager, POST administrativos|Host y Origin exactos, CSRF, Fetch Metadata same-origin y límites por sesión
api, GET /auth/mercadolibre/callback|Navegación externa legítima, state único y cookie de flujo. Sin exigir Origin del panel
api, POST /webhooks/mercadolibre|Servidor a servidor sin cookie ni CSRF de usuario. Envolvente estricta y límites
demo|Solo estáticos sin credenciales
Otros|404 o denegación. Incluye métricas, laboratorios, proveedores internos, bases y rutas de control

apps/web/lib/admin-session.ts valida sesión SSR y reenvía solo la cookie admitida. El BFF comprueba origen y metadatos. El puente privado usa __Host-flow Secure, HttpOnly, SameSite=Lax, Path=/ y 120 s. Mantener sesión administrativa Strict, Secure, HttpOnly y sin Domain compartido. La duración de flujo debe cubrir la navegación prevista sin prolongar state. Rechazar cookies repetidas, retorno libre y headers reenviados desde clientes. Confiar solo en IP del proxy aislado, reescribir Host y esquema con valores permitidos. Aplicar CSP restrictiva, frame-ancestors none y no-store. Verificar estas condiciones en el borde futuro.
