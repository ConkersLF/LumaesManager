# Consulta técnica preparada para Soporte de Mercado Libre Developers (`Sección 9`)

> **Estado actual:** **Pendiente de envío por el propietario y de evidencia externa.** No se abrió ningún ticket automáticamente ni se accedió a la cuenta del propietario; no incluir `Client Secret`, `Seller ID` privado, cookies, códigos OAuth ni tokens en ninguna consulta.

## 1. Borrador técnico listo para enviar en *Soporte para integradores* (DevCenter)

```text
Asunto: Consulta sobre cadena exacta de scopes OAuth devuelta por POST /oauth/token (App ID 1932960715884204 · MLM)

Estimado equipo de Soporte de Mercado Libre Developers:

Operamos la aplicación productiva "Lumaes Manager" (App ID: 1932960715884204, sitio México MLM, Redirect URI: https://api.lumaes.store/auth/mercadolibre/callback) con Authorization Code, Refresh Token y PKCE habilitados, unidad de negocio Mercado Libre y VIS deshabilitado.

Durante el intercambio POST https://api.mercadolibre.com/oauth/token (grant_type=authorization_code con PKCE), nuestro validador estricto de seguridad rechazó localmente el campo JSON "scope" (longitud observada: 375 caracteres) porque solo esperaba los valores básicos documentados ("offline_access read write"), antes de permitir la llamada de identidad GET /users/me.

Para implementar una política exacta de mínimo privilegio sin habilitar permisos no documentados ni efectuar intentos exploratorios, requerimos confirmación oficial de los siguientes puntos respecto a la aplicación 1932960715884204 en MLM:

1. ¿Qué lista exacta y literal de tokens en el campo "scope" devuelve POST /oauth/token cuando un usuario administrador autoriza nuestra aplicación con su configuración aprobada actual?
2. ¿Cuál es la correspondencia literal exacta en "scope" (URN o texto simple) para cada uno de nuestros permisos funcionales habilitados:
   - Usuarios (Lectura y escritura)
   - Comunicación pre y posventa (Lectura y escritura)
   - Venta y envío de productos (Lectura)
   - Facturación de ventas (Lectura)
3. Cuando la aplicación utiliza esquema granular (URN), ¿qué identificador exacto habilita la consulta GET /users/me y cómo se representa el acceso sin conexión para emisión/renovación de refresh_token (si permanece "offline_access" literal o cambia)?
4. ¿Coexisten los scopes clásicos ("read", "write", "offline_access") con los URNs en la misma respuesta, y se emite por defecto algún scope administrativo global adicional (p. ej. lectura de perfil/OAuth)?
5. Confirmación de que ningún permiso configurado para la App 1932960715884204 pertenece a Mercado Pago ni emite scopes de unidad distinta a Mercado Libre.
6. Aclarar si el arreglo "scopes" devuelto por GET /applications/1932960715884204 coincide literalmente con los tokens emitidos en POST /oauth/token tras el consentimiento del vendedor.

Quedamos atentos a su confirmación técnica para alinear nuestra validación OAuth de forma segura.
```

## 2. Información mínima que debe aportar el proveedor

1. Lista literal exacta (sensible a mayúsculas/minúsculas) de **todos** los tokens posibles en `token.scope` para `1932960715884204` tras consentimiento en `MLM`.
2. Correspondencia 1:1 de cada token con su módulo funcional y nivel (`solo lectura` vs `lectura y escritura`), aclarando explícitamente si aparece algún token administrativo (`urn:global:...`) y cuál autoriza `GET /users/me`.
3. Aclaración explícita de si `offline_access` se devuelve literalmente o mediante otro identificador al usar permisos granulares.
4. Confirmación explícita de exclusión total de Mercado Pago (`urn:mp:` ausente).

## 3. Condiciones para considerar suficiente la respuesta

La evidencia externa se considerará suficiente únicamente cuando:

- Provenga de un canal oficial autenticado de Mercado Libre Developers (respuesta formal al caso del propietario en Soporte/DevCenter o documentación oficial publicada que coincida 1:1 con `1932960715884204`).
- Permita construir una allowlist cerrada en `scope-policy.cjs` donde **cada token aceptado** tenga significado y nivel documentados, garantice separación estricta frente a Mercado Pago y módulos no autorizados (Publicación, Publicidad, Métricas, Promociones), y permita probar cada variante y negativa de forma aislada antes de aprobar un tercer intento.
