# Evaluación técnica de `GET /applications/{APP_ID}` (`Sección 10`)

Con base en la revisión documental de `gestiona-tus-aplicaciones` y referencias de la API de Mercado Libre —sin ejecutar ninguna llamada contra Mercado Libre y sin añadir la ruta al mediador—, se evalúa la utilidad y límites de `GET https://api.mercadolibre.com/applications/1932960715884204`:

## 1. Información que devuelve y autenticación requerida

- **Método y ruta:** `GET https://api.mercadolibre.com/applications/{APP_ID}` (`APP_ID = 1932960715884204`).
- **Autenticación requerida:** Exige cabecera `Authorization: Bearer $ACCESS_TOKEN` válido perteneciente a la cuenta/aplicación consultante (retorna `401 Unauthorized` o `404` sin token válido o sin autorización suficiente).
- **Metadatos devueltos documentados:** Identificador (`id` / `client_id`), `name` / `short_name`, `status` (p. ej. `active`), `origin` (p. ej. `"ML"` para confirmar separación respecto a Mercado Pago `"MP"`), `redirect_uris`, y en ejemplos de respuesta de la API aparece el arreglo `scopes` asociado a la configuración de la aplicación. *(En referencias SDK se señala también que campos de propietario como `owner_id` han variado por controles de privacidad).*

## 2. ¿Resuelve el contrato real de scopes granulares? Diferencia crítica

| Aspecto | Qué aporta `GET /applications/{APP_ID}` | Qué NO puede sustituir |
|---|---|---|
| Configuración vs. concesión | Refleja la configuración general declarada para la **aplicación** (incluyendo `origin: "ML"` y posibles `scopes` declarados a nivel app). | **No refleja necesariamente** qué permisos otorgó o restringió un vendedor concreto al pulsar *Autorizar* en `/authorization`. |
| Formato en `/oauth/token` | Permite validar coherencia de `origin` (`"ML"` vs `"MP"`) y configuración general una vez exista un token. | **No garantiza reproducir palabra por palabra** la cadena exacta emitida en `POST /oauth/token` (p. ej. combinación exacta de URNs + `offline_access` + posibles alcances de cuenta o rol administrador). |
| Viabilidad actual | Requiere un `$ACCESS_TOKEN` vigente y `Client Credentials` está **deshabilitado** en `1932960715884204`; además, hoy **existen cero tokens custodiados** en `lumaescommercial`. | No sirve como herramienta previa al primer intercambio exitoso sin realizar antes otra autorización externa o contar con otro token válido ajeno a este entorno. |

## 3. Alternativas disponibles sin obtener otro token ni ampliar egreso

1. **Inspección visual directa por el propietario en DevCenter (*Mis aplicaciones*):** Permite comprobar sin ejecutar endpoints de API los módulos funcionales marcados, el estado en producción, la unidad Mercado Libre (`ML`) y la ausencia de Mercado Pago/VIS.
2. **Consulta escrita oficial al Soporte para Integradores de Mercado Libre Developers:** Es el único mecanismo seguro previo a un tercer consentimiento para obtener de forma autoritativa el mapeo exacto de cadenas `scope` (URNs y básicos) que emite `/oauth/token` para la aplicación `1932960715884204` en `MLM`.

**Decisión operativa:** Se mantiene `GET /applications/{APP_ID}` **fuera** de `egress.cjs` y de `guard_v3.sql`, sin ampliar los permisos de egreso de Lumaes Manager.
