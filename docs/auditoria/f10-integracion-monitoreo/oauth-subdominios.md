# OAuth en navegador

Los hosts privados de Chromium fueron manager.contract.test, api.contract.test, provider.contract.test y demo.contract.test bajo TLS en 8443. El runner genera CA y certificados efímeros y registra confianza local solo en su contenedor. El mapeo de nombres se limita al proceso de navegador. Se usa una sesión F04 obtenida por login ficticio e instalada por el ensayo en cookie __Host-admin, HttpOnly, Secure, Path=/, SameSite=Strict sin Domain.

~~~mermaid
sequenceDiagram
 participant M as Manager
 participant A as API
 participant P as Proveedor privado
 M->>A: Preparación opaca ligada a sesión y state
 A->>P: Desafío PKCE y cookie de flujo exclusiva de API
 P->>A: Código y state
 A->>M: 303 a continuación fija sin parámetros
 M->>M: POST del mismo origen y sesión original
 M->>P: Canje servidor con verificador y validación de identidad
~~~

POST /begin exige origen exacto. GET /prepare consume una reserva Redis y prepara correlación __Host-flow Lax restringida a API. El callback GET /auth/mercadolibre/callback consume la correlación del navegador. La continuación conserva en Redis durante un máximo de 120 segundos una reserva de canje ligada al resumen de sesión. Redis necesita aislamiento y cifrado de transporte antes de producción. La página de continuación no transporta el código a manager. POST /finish consume atómicamente la reserva, valida sesión, state de F08 y PKCE. El callback y el canje usan la misma URI privada. No se acepta un destino libre. Se usan no-store, no-referrer y CSP con nonce y bloqueo de marcos.

Un formulario nativo con no-referrer produjo origen no aceptado. Se corrigió con fetch del mismo origen conservando la validación CSRF. Chromium comprobó enlace, navegador distinto, replay, origen demo rechazado, manipulación de continuación y sesión revocada. La suite anterior cubre caducidad de state. No se ensayó un proveedor real de sitio externo. El proveedor privado comparte sitio registrable con los subdominios. La integración del BFF con cookie real de manager.lumaes.store, el dominio api.lumaes.store y el retorno registrado https://api.lumaes.store/auth/mercadolibre/callback deben validarse aparte. demo.lumaes.store queda excluido.
