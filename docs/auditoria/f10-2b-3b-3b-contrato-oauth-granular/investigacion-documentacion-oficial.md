# Investigación de documentación oficial de Mercado Libre y RFC 6749

Siguiendo la instrucción de distinguir estrictamente fuentes oficiales, resultados indexados, ejemplos comunitarios e hipótesis (sin inventar identificadores), se investigaron las guías indicadas mediante consultas indexadas sobre los portales oficiales de México, Argentina y Brasil y sobre `rfc-editor.org`. *(Nota técnica: al igual que en `F10.2B.3B.3A`, las consultas públicas indexan resúmenes oficiales sin exponer un apéndice público de URNs en el portal).*

## 1. Hallazgos en documentación oficial indexada (MX, AR y BR)

| Fuente oficial consultada | Contenido técnico verificado | Vacío detectado respecto al incidente de 375 caracteres |
|---|---|---|
| `autenticacion-y-autorizacion` (`.mx` / `.ar` / `autenticacao-e-autorizacao` `.br`) y `primeros-pasos-in-house` | Documentan OAuth 2.0 (`response_type=code`, `grant_type=authorization_code`, PKCE, `grant_type=refresh_token`), `client_id`, `client_secret`, `redirect_uri`, vigencia de ejemplo (`10800`/`21600` s) y payload ilustrativo con `"scope": "offline_access read write"`. | No documenta la representación cuando la app utiliza scopes granulares URN ni aclara si `read`/`write` coexisten o son reemplazados. |
| `permisos-funcionales` (`.mx` / `.ar`) y `permissoes-funcionais` (`.br`) | Definen módulos funcionales por área (`Usuarios`, `Publicación`, `Comunicación`, `Venta y envío`, `Facturación`, `Publicidad`, `Métricas`, `Promociones`), niveles lectura vs lectura/escritura y requisito de usuario `administrador`. | No contiene tabla oficial que traduzca cada casilla de DevCenter en un identificador literal `urn:ml:...` o `urn:global:...`. |
| `gestiona-tus-aplicaciones` y `crea-una-aplicacion-en-mercado-libre-es` | Documentan registro, límite de 5 apps, revisión (~3 días), credenciales, `redirect_uri` y `GET https://api.mercadolibre.com/applications/$APP_ID` con campo `"origin": "ML"` (separado de Mercado Pago). | No especifica el mapeo de scopes URN devueltos en `POST /oauth/token` para permisos funcionales activos. |
| `soporte-para-integradores` | Canaliza soporte técnico oficial autenticándose con cuenta de desarrollador en DevCenter. | Requiere consulta directa del propietario para respuestas específicas sobre la aplicación `1932960715884204`. |
| Usuarios / identidad (`GET /users/me`, `usuarios-y-aplicaciones`) | Documenta `Authorization: Bearer $ACCESS_TOKEN` hacia `https://api.mercadolibre.com/users/me` para validar usuario autenticado; errores `401`/`403` si faltan permisos. | No especifica qué token URN concreto habilita `/users/me` bajo esquema granular cuando `read` simple no basta o está ausente. |

## 2. Verificación negativa explícita en portales oficiales

Se ejecutaron búsquedas dirigidas exclusivamente sobre:

- `developers.mercadolibre.com.mx`
- `developers.mercadolibre.com.ar`
- `developers.mercadolivre.com.br`
- `global-selling.mercadolibre.com`
- `developers.mercadolibre.com`
- `github.com/mercadolibre`

**Resultado:** Cero coincidencias oficiales publicadas para cadenas `"urn:ml:"` o `"urn:global:"` dentro de los portales de documentación consultados (`No exact matches were found matching "urn:ml:" OR "urn:global:" across the specified Mercado Libre developer portals`). Tampoco se halló en SDKs públicos de `github.com/mercadolibre` un catálogo de URNs funcionales.

## 3. Estándar `RFC 6749` (`§3.3` y `§5.1`)

- **[RFC 6749 §3.3](https://www.rfc-editor.org/rfc/rfc6749.html#section-3.3) y Apéndice A.4:** Definen `scope = scope-token *( SP scope-token )`, `scope-token = 1*NQCHAR` con `NQCHAR = %x21 / %x23-5B / %x5D-7E` (sensible a mayúsculas/minúsculas, separado únicamente por espacio ASCII `0x20`). Esto coincide exactamente con `parse()` en [scope-policy.cjs](../../../infrastructure/commercial/scope-policy.cjs#L9-L18).
- **[RFC 6749 §5.1](https://www.rfc-editor.org/rfc/rfc6749.html#section-5.1):** Establece que en la respuesta de token el campo `scope` es opcional únicamente si es idéntico al solicitado y obligatorio en caso contrario. Dado que Lumaes Manager no envía `scope=` en la URL de autorización (`/authorization`), los permisos devueltos reflejan lo configurado en la aplicación y concedido por el vendedor en el servidor autorizador, lo que hace inválido deducir o omitir `scope` sin confirmación del proveedor.

## 4. Referencias comunitarias e hipótesis (NO acreditadas como contrato)

- En foros de desarrolladores (p. ej. `es.stackoverflow.com/questions/634244` y consultas relacionadas con `unauthorized_scopes`) se documentan empíricamente ejemplos de respuestas reales en otras integraciones con tokens como `offline_access`, `urn:global:admin:oauth:/read-only`, `urn:ml:mktp:offers:/read-write`, `urn:ml:mktp:orders-shipments:/read-only`, `urn:ml:mktp:publish-sync:/read-write` y `urn:ml:mktp:ads:/read-write`.
- **Clasificación estricta:** Dichos ejemplos son referencias comunitarias no normativas. No acreditan los nombres URN para *Usuarios*, *Comunicación pre y posventa*, *Facturación de ventas*, ni prueban si en `1932960715884204` aparecen `read`/`write`, `offline_access` u otros URNs adicionales dentro de los 375 caracteres observados.
