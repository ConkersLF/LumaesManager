# Custodia externa `H-07` (`Sección 5`)

## 1. Confirmaciones recibidas del propietario

- El propietario confirmó previamente disponer de `.box` del `17` y `20` de diciembre, llaves del `20` de diciembre declaradas inicialmente y credenciales privadas necesarias.
- Ante nuestra consulta sobre pendientes (`Sección 5`), el propietario confirmó:
  1. Almacenamiento externo y separación segura entre respaldos `.box` y llaves de recuperación.
  2. Disponibilidad de la llave correspondiente al respaldo histórico del `17` de diciembre (`C:\Users\Conkers\.lumaes-custodia\KeyLumaesManager-20261217.txt`).

## 2. Incidencia operativa observada durante `Verify` (`20-dic`) y mitigación aplicada

- Al intentar ejecutar privadamente `Verify` sobre `lumaescommercial-prep-20261220-123135.box`, el propietario constató que **no localizó la clave de `43` caracteres correspondiente a ese archivo del `20` de diciembre** (solo disponía de la del `17`, perteneciente a la instalación anterior al formateo).
- Adicionalmente, al generar la nueva clave del `21` de diciembre, inicialmente se guardó `Clave independiente de recuperacion.txt` dentro de `D:\RespaldosLumaes\` junto a los `.box`. De inmediato se instruyó y ejecutó su traslado fuera de la carpeta de respaldos hacia **`C:\Users\Conkers\.lumaes-custodia\KeyLumaesManager-20261221.txt`** (`133` bytes, separada de `D:\RespaldosLumaes\`), sin leer ni exponer jamás su contenido en consola ni chat.

## 3. Inventario de metadatos observados *(sin abrir secretos)*

| Ubicación | Archivo (solo metadatos) | Estado documental |
|---|---|---|
| `D:\RespaldosLumaes\` | `lumaescommercial-prep-20261217-155000.box` (`1595 B`, `17/12`) | Copia histórica pre-formateo (distinta `installation.id`) |
| `D:\RespaldosLumaes\` | `lumaescommercial-prep-20261220-123135.box` (`1595 B`, `20/12`) | **No verificable (clave extraviada)** — no se presenta como recuperable |
| `D:\RespaldosLumaes\` | `lumaescommercial-prep-20261221-recup.box` (`1881 B`, `21/12 20:10`) | **Respaldo vigente verificado** (`Backup` + `Verify` con `:3c-close-01`) |
| `C:\Users\Conkers\.lumaes-custodia\` | `KeyLumaesManager-20261213.txt` (`105 B`), `KeyLumaesManager-20261217.txt` (`133 B`), `KeyLumaesManager-20261221.txt` (`133 B`), `fc67c513-49fa-47b0-aafa-7d54aeef7740.json` (`161 B`) | Custodia local fuera del repositorio y separada de `.box` |

- **Pendiente de cierre en `H-07`:** confirmar que la copia externa de resguardo del propietario incluye ya **`KeyLumaesManager-20261221.txt`** y **`lumaescommercial-prep-20261221-recup.box`** almacenados en medios separados.
