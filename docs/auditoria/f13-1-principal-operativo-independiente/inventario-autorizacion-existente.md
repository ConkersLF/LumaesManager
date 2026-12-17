# Matriz previa a la implementación · F13.1

Base ebc11e8b8910b20bcb8043de04d824310dd5c985. Se localizaron los 29 informes posteriores de F12.6.1, incluidos ambos handoffs. Se conservan fuera del commit. Se revisaron los antecedentes de seguridad F04, F06–10, F10.2A.2, decisiones y envíos F11.2–3 y F12.1, F12.5 y F12.6.1.

|Componente observado|Autoridad actual|Responsabilidad futura|
|---|---|---|
|AdminAuth y BFF|Cookie, digest, sesión en PostgreSQL, Redis disponible, OWNER activo, origen y cabecera interna|Solo gestión humana y consulta de auditoría|
|admin-sales y admin-catalog|Binding fijo de negocio y vendedor, conexión, generación, gate SNAPSHOT, permisos y expiración|Reutilizar binding sin heredar sesión|
|MarketConnection, OAuth y MarketAudit|Actor humano y custodia, generación, ámbitos y estado|Validar metadatos sin revelar tokens ni habilitar renovación|
|Interlock y Operations|Permiso por modo y época, parada ante fichero inválido. El monitor utiliza contexto administrativo|Revalidar permiso privado antes de cada efecto. STOP domina|
|Inbox y SalesNotice|Recepción técnica, reservas con propietario, vencimiento y SKIP LOCKED, BullMQ como transporte|Despachar y consumir exigirán concesiones distintas|
|Workers y sincronización|Procesos separados, sin prueba general de identidad operativa|El nombre del proceso y los datos de cola no otorgan autoridad|
|PrivateFlow, ReplyFlow y decisiones|Contexto privado con comprobaciones de sesión, ámbito y barreras de entrada|No sustituir por un OWNER simulado|
|SendIntent, SendKey y SendAudit|Intención, exclusión, recibos y resultados inciertos|No modificar, enviar ni resolver incertidumbre|
|market_disabled y producción|Restricción SQL y decisiones humanas|Conservar cierres y no otorgar capacidades|

El BAT exige 18 migraciones. Para evitar romper el arranque se elegirá una extensión SQL explícita independiente con permisos mínimos. La autoridad de ejecución será una firma de servicio comprobada en un mediador de confianza, nunca una cookie ni la mera posesión de un UUID.
