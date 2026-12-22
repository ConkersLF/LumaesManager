# H-02 — Protección del inventario diagnóstico cifrado

## Archivo modificado

- [`infrastructure/commercial/scope-policy.cjs`](../../../../infrastructure/commercial/scope-policy.cjs) (`SHA-256`: `D12C6FE19A6805664DF889F7717D84E40B1850ED9C0949685540E0A8BAC307E5`, cambio `+112/-17` líneas).

## Hallazgos corregidos

Durante la auditoría independiente se acreditaron las siguientes debilidades en `inventory(raw, ring, binding, excluded)`:
1. `TypeError` al omitir el cuarto argumento `excluded`.
2. Comprobación ingenua mediante coincidencia literal completa (`s.includes(v)`), vulnerable a fragmentos de secretos, variaciones de capitalización o tokens de alta entropía incluidos dentro de cadenas de scope sintéticas.
3. Exposición innecesaria de cadenas potencialmente sensibles dentro de `names` en lugar de convertirlas a huellas HMAC opacas.

## Estrategia implementada de minimización y sanitización

Sin modificar la decisión de aceptación ni guardar respuestas OAuth completas, `inventory(raw, ring, binding, excluded = [])` incorpora defensa en profundidad conservadora:

1. **Tratamiento seguro de `excluded`:**
   - Parámetro por defecto `excluded = []` (elimina el `TypeError` por omisión).
   - Filtrado seguro de elementos vacíos, espacios o no-string dentro de un arreglo válido para no romper URNs legítimas (`withEmpties` conserva URNs válidas).
   - **Fail-closed si `excluded` no es un arreglo** (por ejemplo `{ not: 'an-array' }`): fuerza redacción total (`names = []`, todos los candidatos quedan en `fingerprints` HMAC y `minimized` contabiliza la redacción).
2. **Protección frente a secretos completos, fragmentos y capitalización:**
   - Normaliza a minúsculas únicamente para comparar material sensible contra `excluded`, extrayendo coincidencias completas y fragmentos de longitud mínima de **6 caracteres** (prefijo, tramo intermedio y sufijo), además de marcadores cortos explícitos (por ejemplo `'ALPH'` detecta `urn:ml:demo:alpha:/read-only` conservando `bravo`).
3. **Minimización conservadora ante alta entropía / datos arbitrarios / espacios ajenos:**
   - Cadenas fuera del espacio esperado de Mercado Libre (`urn:mp:...`, `urn:other:...`), identificadores con patrones numéricos/identidad (como fragmentos tipo ID de vendedor) o cadenas hexadecimales/alta entropía son enviadas a `fingerprints` HMAC y nunca almacenadas en claro en `names`.
   - Contabiliza explícitamente `minimized` en el sobre abierto por `review()`.
4. **Compatibilidad con la frontera máxima `2048`/`2049`:**
   - Cadenas válidas en formato hasta `2048` bytes pueden generar inventario diagnóstico (`v2.<kid>...`); a partir de `2049` bytes o con caracteres de control/salto de línea (`\n`), `inventory()` devuelve `null` y `summary()` reporta `scope_too_long` o `scope_invalid_format`.
5. **Aislamiento de salida:**
   - El diagnóstico nunca se expone por HTTP, navegador, logs estructurados (`oauth.cjs` solo registra banderas booleanas agregadas `read`/`write`/`offline_access` y `reason`), consola ordinaria ni ZIPs de intercambio.

## Limitación documentada explícitamente

Ninguna heurística ni coincidencia parcial permite distinguir matemáticamente todo secreto u ofuscación arbitraria disfrazada como permiso URN sintácticamente válido. Por ello, ante duda o falta de reconocimiento estricto, el diseño **prioriza la minimización opaca (HMAC irreversible)** asumiendo pérdida deliberada de recuperabilidad literal en `names`.

## Cobertura verificada en pruebas

Validado en [`apps/api/test/oauth-granular-audit-3c.test.ts`](../../../../apps/api/test/oauth-granular-audit-3c.test.ts#L317-L379):
- Frontera `2048` (cifra) vs `2049` (`null`).
- `excluded` omitido sin error.
- Entradas vacías/nulas/numéricas dentro de `excluded` sin falsos positivos.
- `excluded` inválido no-arreglo (`names=[]`, `minimized=1`).
- Exclusión de secretos completos, fragmentos `>= 6` chars, variaciones de capitalización, IDs numéricos y payloads de alta entropía (`clientsec`, `codeverifier`, `abc123`, `900719`, `a1b2c3` ausentes de `JSON.stringify(reviewed)`).
