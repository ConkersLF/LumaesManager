# Verificación del respaldo histórico del `20` de diciembre (`Sección 6`)

## 1. Preparación y compatibilidad comprobada

Antes de invocar [`scripts/commercial-backup.ps1`](../../../../../scripts/commercial-backup.ps1), se comprobó en la imagen candidata `lumaescommercial:3c-close-01`:
- `admin.cjs` requiere conectividad contra `postgres:5432` para levantar la base temporal `restore_<hex>` durante `Verify`, por lo que `Verify` se preparó una vez recuperado `lumaescommercial-postgres-1`.
- El checksum observado en la base viva (`37Uij2VTEub9Q8B4bmC82v2AZZcF7Ynn2Fktvb6InPM`) coincide exactamente con `hash(schema + guard)` (`CURRENT_CHECKSUM`) dentro de `lumaescommercial:3c-close-01`, acreditando compatibilidad plena sin usar `-AllowLegacy2A` ni modificar el `.box` original.
- Se verificó en seco el perfil de servicios Compose (`provision`, `migrate`, `web`, `proxy`, `receiver`, `api`) resolviendo `6/6` a `lumaescommercial:3c-close-01`.

## 2. Resultado sobre `lumaescommercial-prep-20261220-123135.box`

- **Estado:** **NO VERIFICABLE (bloqueo por clave extraviada del `20` de diciembre)**.
- El archivo existe (`1595` bytes, `20/12/2026 12:31:37 p. m.`), permanece intacto y sin alteraciones en `D:\RespaldosLumaes\`, pero el propietario confirmó disponer únicamente de la clave del `17` de diciembre (correspondiente a la instalación anterior al formateo, cuyo `installation.id` difiere del actual) y no encontrar la clave correspondiente al `.box` del `20` de diciembre.
- Conforme a la **Sección 6** (*"No presentar un respaldo como recuperable únicamente porque el archivo existe"*), `lumaescommercial-prep-20261220-123135.box` queda formalmente **excluido como respaldo recuperable** y no se ejecutó `Rehydrate` ni fuerza bruta.

## 3. Sustitución segura antes de promover servicios

Como el PostgreSQL comercial real ya había sido recuperado sin pérdida de datos (`PREPARACION`, `gen=1`, `0` flows/tokens), se sustituyó la dependencia operativa generando una nueva clave independiente (`GenerateKey`, movida fuera de `D:\RespaldosLumaes\` hacia `.lumaes-custodia\KeyLumaesManager-20261221.txt`) y ejecutando privadamente `Backup` + `Verify` con `$close3c` en `D:\RespaldosLumaes\lumaescommercial-prep-20261221-recup.box` (`restored restore_8612bb98a1fb675e 0 0 format=2 schema=37Uij2VTEub9 mode=PREPARACION gen=1 deferred=true`, `1881` B).
