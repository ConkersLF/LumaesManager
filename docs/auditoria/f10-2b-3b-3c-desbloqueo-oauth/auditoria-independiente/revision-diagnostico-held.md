# Revisión del diagnóstico de scopes dentro de custodia restringida (`held`) (Sección 19)

## Estado de sobres diagnósticos y compatibilidad

- Se conserva lectura compatible en [`scope-policy.cjs:151-169`](../../../../infrastructure/commercial/scope-policy.cjs#L151-L169) sobre sobres históricos **`scopes-3a-v1`** y actuales **`scopes-3c-v1`**, anidados en el sobre **`v2.<kid>`** de `flows.tokens` (`oauth.cjs:353-364`).
- En un flujo `held` restringido:
  - `flows.scope` almacena únicamente el marcador público `'IDENTITY_VALIDATED_SCOPE_REVIEW_REQUIRED'`.
  - Dentro de `flows.tokens` cifrado (`v2.<kid>`) viven: `policy`, `capabilities: []`, `evidence: summary(token.scope)`, `inventory: box_3c_v1`, `access`, `refresh` y `expires`.
- [`scope-review.cjs:111`](../../../../infrastructure/commercial/scope-review.cjs#L111) consulta exclusivamente `status = 'rejected' AND tokens IS NULL AND identity_id IS NULL`. Confirmado por código y pruebas unitarias que no expone ni abre inventarios en filas `held`.

## Clasificación de recuperabilidad en custodia restringida ([`HALLAZGO-06`](hallazgos-seguridad.md))

| Categoría | Elemento en fila `held` restringida | Plazo / Restricción |
| :--- | :--- | :--- |
| **Cifrado y recuperable por CLI administrativo futuro** | `evidence` (`summary` con conteos `ml`, `ro`, `rw`, `read`, `write`, `offline_access`, `length`) y `names` dentro de `inventory` (para URNs ML seguras `<= 32` chars). | `evidence` no tiene vencimiento interno propio dentro de `flows.tokens`; `inventory` vence en **7 días** (`review()` lanza `'expired'`). |
| **Irreversible incluso dentro del sobre** | `fingerprints` HMAC-SHA256 para cualquier segmento ML `> 32` caracteres, URN no canónica (`_`, `2`/`4` segmentos), `global:admin` o valor opaco. | Hash unidireccional vinculado a `binding` y llave activa; imposible recuperar texto original. |
| **Nunca conservado** | Cuerpo HTTP completo de Mercado Libre ni encabezados de respuesta; literales filtrados por `excluded`. | Eliminados deliberadamente desde el intercambio. |

## Análisis crítico y propuesta mínima para futuras revisiones privadas

- **Brecha actual:** para que el propietario inspeccione `evidence` o `names` recibidos tras un eventual consentimiento `held`, hoy **no existe ninguna herramienta administrativa (`CLI`)**, y cualquier script ad-hoc que abra `flows.tokens` tendría necesariamente que descifrar el JSON completo junto con `access_token` y `refresh_token` en memoria, aumentando superficie de exposición de credenciales activas. Adicionalmente, pasados 7 días, `review()` bloqueará `inventory.names`.
- **Propuesta mínima (no implementada durante esta auditoría):**
  1. Antes de promover la operación de revisión humana posterior a un tercer intento exitoso, separar opcionalmente el inventario diagnóstico cifrado de `held` en una columna de metadatos dedicada (o ampliar `scope-review.cjs` con un subcomando local `--held-summary` estrictamente privilegiado vía rol `archive`/`postgres` en contenedor `PREPARACION` sin red) que descifre únicamente `evidence` e `inventory` y descarte/no imprima jamás `access`/`refresh`/`identity`/`set`, bajo las mismas compuertas `PREPARACION` y `!stopped`.
  2. Mantener prohibida toda exposición vía HTTP, navegador, logs o ZIP.
