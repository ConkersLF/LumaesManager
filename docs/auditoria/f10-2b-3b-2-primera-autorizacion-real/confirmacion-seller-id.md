# F10.2B.3B.2 · Confirmación de Seller ID

## 1. Validación interna automatizada (sin exposición del valor)

Antes de solicitar la validación del propietario, se comparó el digest HMAC/SHA-256 interno (`'seller:' + seller`) entre PostgreSQL (`public.installation`, transacción `READ ONLY`) y los archivos `/run/secrets/config` de `api`, `web`, `receiver` y `proxy`:

- **`validFormat` (`^[1-9][0-9]{0,19}$`):** `True`
- **`appMatches` (`1932960715884204`):** `True`
- **`allFiveEqual`:** `True`

En ningún momento se leyó, imprimió ni transcribió el identificador real del vendedor en consola, logs o chat.

---

## 2. Confirmación personal del propietario

El propietario ejecutó privadamente en su consola local PowerShell 5.1 el procedimiento de [`validacion-seller-id.md`](../f10-2b-3b-1-verificacion-operativa/validacion-seller-id.md) contra su registro privado de cuenta vendedora y reportó explícitamente:

- Resultado obtenido: **`COINCIDE`**

Además, otorgó autorización expresa (`"Si en ambas"`) para continuar con los Bloques C, D y apertura puntual en Bloque F.
