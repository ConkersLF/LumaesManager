# F10.2B.2B · Validación matemática y en PostgreSQL de cuotas de `preserve()`

Revisión y corrección crítica previa a la publicación sobre [schema.sql](file:///D:/Desarrollo/LumaesManager/infrastructure/commercial/schema.sql), [guard_v2.sql](file:///D:/Desarrollo/LumaesManager/infrastructure/commercial/guard_v2.sql), [admin.cjs](file:///D:/Desarrollo/LumaesManager/infrastructure/commercial/admin.cjs) y [receiver.cjs](file:///D:/Desarrollo/LumaesManager/infrastructure/commercial/receiver.cjs).

## 1. Inconsistencia detectada antes de corregir

En la versión de `F10.2B.2A.1`, `preserve()` verificaba:
1. `pg_total_relation_size('public.notices') >= 268435456` (`256 MiB`).
2. `m = 'missing-id' AND (pg_total_relation_size('public.notices') >= 33554432 OR count(*) >= 20000)`.
3. `m = 'variant' AND (pg_total_relation_size('public.notices') >= 100663296 OR count(*) >= 50000)`.

Se detectaron **tres problemas reales**:
- **`100663296 B = 96 MiB` (no `100 MiB`).**
- **Acoplamiento con el tamaño total de tabla:** cuando avisos canónicos legítimos hacían crecer `public.notices` por encima de `96 MiB`, cualquier nuevo aviso legítimo `variant` o `missing-id` quedaba bloqueado artificialmente aunque hubiera `0` avisos de abuso.
- **Cálculo de reserva canónica:** midiendo el peor caso real de longitud en PostgreSQL 18 (recursos `180` B + eventos `128` B + PK + índice parcial), `20 000 missing-id` + `50 000 variant` consumían hasta `~97.5 MiB` (dejando `~158.5 MiB`, ligeramente por debajo de `160 MiB` si el 100 % de las filas de abuso usara longitud máxima).

## 2. Corrección implementada y verificada

1. **Cortocircuito de duplicados antes del techo:** `SELECT EXISTS(SELECT 1 FROM public.notices WHERE generation=g AND topic=t AND resource=r AND event=e AND action=a) INTO known;`. Un duplicado jamás incrementa filas ni bytes, por lo que **siempre devuelve `ok-duplicate` (`true`)** incluso con la tabla a `256 MiB` llenos.
2. **Desacoplamiento total entre clases:** se eliminaron los checks de bytes acoplados (`32 MiB` / `96 MiB`), dejando exclusivamente conteos independientes por clase apoyados en el índice parcial `notices_reason_abuse_idx`:
   - `reason = 'missing-id'` → máximo **`20 000`** filas (`err:capacity_unverified` → HTTP `429`).
   - `reason = 'variant'` → máximo **`45 000`** filas (`err:capacity_variant` → HTTP `429`).
   - Global `pg_total_relation_size('public.notices') >= 268435456` (`256 MiB`) → (`err:capacity` → HTTP `503`).
3. **Paridad de actualización y compatibilidad:** [guard_v2.sql](file:///D:/Desarrollo/LumaesManager/infrastructure/commercial/guard_v2.sql) iguala byte a byte el cuerpo de `preserve()`, y [admin.cjs](file:///D:/Desarrollo/LumaesManager/infrastructure/commercial/admin.cjs) conserva `KNOWN_V1_GUARDED`, `KNOWN_V2_GUARDED` y `KNOWN_V3_GUARDED` (`IxSnG5VQI3ut11YlnMsg_uqPb-zCkTaDXHrzOwZ7Xww`) para respaldos y `upgrade_v2`.

## 3. Resultados reales en PostgreSQL 18 efímero (`scripts/commercial-quota-test.ps1`)

- **Paridad fresh vs. upgrade:** **`UPGRADE_PRESERVE_IDENTICAL=true`** (exit `0`).
- **Escenario 1 (`100 000` avisos canónicos = `147.59 MiB > 96 MiB`):** nuevo `missing-id` → **`ok-new`**, nuevo `variant` → **`ok-new`**, nuevo canónico → **`ok-new`**.
- **Escenario 2 (saturación independiente `missing-id` = `20 000` filas peor caso → `29.66 MiB`):** fila `20 001` → **`err:capacity_unverified`**, duplicado → **`ok-duplicate`**, nueva clase `variant` → **`ok-new`**, canónico → **`ok-new`**.
- **Escenario 3 (saturación combinada `missing-id` `20 000` + `variant` `45 000` filas peor caso → `79.52 MiB` totales):** fila `45 001` `variant` → **`err:capacity_variant`**, duplicado `variant` → **`ok-duplicate`**, nuevo canónico → **`ok-new`**, `SET ROLE intake` → **`false`** (HTTP `200`).
- **Reserva canónica real medida encima de ambas cuotas de abuso al 100 %:** **`176.48 MiB`** disponibles hasta `256 MiB` (`> 160 MiB`), dando cabida a **`155 003` filas canónicas adicionales** (`261.05 MiB` al cruzar `256 MiB`).
- **En `261.05 MiB` llenos:** canónico nuevo → `err:capacity`, `missing-id` nuevo → `err:capacity`, `SET ROLE intake` duplicado → **`true`** (`ok-duplicate`), además de la ráfaga en memoria `MAX_MISSING_ID_PER_MIN = 60` (`429` verificado en `abuse_check.cjs`).

## 4. Limitación residual documentada

Al no incluir Mercado Libre firma criptográfica verificable en estos avisos, un atacante que logre eludir WAF/rate-limit enviando decenas de miles de peticiones con **`_id` distintos sintéticos** consume parte del espacio canónico restante hasta el techo duro `256 MiB` sin que la capa SQL pueda distinguir autenticidad externa sin consultar a Mercado Libre (lo cual está prohibido hasta autorización posterior).
