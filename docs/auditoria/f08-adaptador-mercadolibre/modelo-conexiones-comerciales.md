# Persistencia y separación

MarketConnection usa UUID interno, negocio y administrador vinculados por claves externas. La combinación única de negocio, proveedor, ambiente, aplicación, sitio y vendedor permite reautorizar la misma relación sin crear dos renovadores y separa aplicaciones distintas. No se usa el vendedor por sí solo para localizar secretos. La aplicación solo puede actualizar columnas de ciclo de vida. La identidad queda fuera del permiso UPDATE.

El par contract/testing es el único admisible en F08. La restricción market_disabled impide commercial incluso si se configura producción. FixtureConnection conserva proveedor, límites SQL y código independientes. No existe conversión ni copia de sus credenciales. Una futura alta requerirá nueva autorización y una migración explícita.

Se guardan actor, permisos efectivos locales, scopes recibidos, fechas de autorización, expiración, revisión, renovación y baja, versión, generación, identificador de clave, par cifrado, intento y estado. MarketAudit registra evento, actor, referencia, versión, intento y hora. El rol de aplicación solo puede consultar e insertar auditoría.

~~~mermaid
stateDiagram-v2
 [*] --> CONNECTED: autorización comprobada
 CONNECTED --> REFRESHING: reclamo exclusivo
 REFRESHING --> CONNECTED: nueva versión
 REFRESHING --> UNCERTAIN: resultado ambiguo
 REFRESHING --> REAUTHORIZE: rechazo definitivo
 CONNECTED --> DISCONNECTED: baja local
 REAUTHORIZE --> CONNECTED: nuevo consentimiento
~~~

La baja invalida respuestas en vuelo y borra el par local. No ejecuta revocación remota.
