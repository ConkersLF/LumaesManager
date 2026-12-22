# Retención, purga y compatibilidad con respaldos

## Política vigente y distinción de mecanismos

| Mecanismo | Estado tras remediación | Alcance y restricciones |
| :--- | :--- | :--- |
| **Expiración lógica (`until` + ventana 7 días)** | Activa y verificada | Todo inventario diagnóstico lleva `until` cifrado con HMAC/GCM + AAD (`scopes-3c-v1` o `scopes-3a-v1`) y está acotado por `updated > now() - 7 days` en consultas de `scope-review.cjs` y `rekey`. |
| **Preservación de antigüedad al rotar llaves** | Corregida (`H-04`) | `admin.cjs rekey` conserva intactos `item.until` y `flows.updated`, impidiendo reiniciar el reloj de 7 días al recifrar un diagnóstico vigente. |
| **Bloqueo de lectura (`scope-review.cjs`)** | Activo y reforzado | Solo lectura local en `PREPARACION` con `stopped = false`, coincidencia de `installation_id` y generación actual (o explícito `--state` marcado como `diagnostic_other_generation`). Nunca por HTTP. |
| **Compatibilidad retroactiva con respaldos anteriores** | Verificada (`17` y `20` dic.) | `schema.sql` (`SHA-256: 2C9696FF782818175C4D210FE877551EC9F58CD6E097FE3EDF768D89E04D3DD1`) y `guard_v3.sql` (`SHA-256: 1B6CDB44B285B707A4A1965D9B7F77FB181FB7055B0E2DA92A585F4A4D37B5F5`) no fueron modificados; `review()` lee tanto `scopes-3a-v1` como `scopes-3c-v1`. |
| **Journal e historial de auditoría** | Preservado | No se borró ningún registro de `flows`, `api_audit` ni `journal`; `rekey` añade `:scopes=<n>` de forma aditiva al texto de `journal`. |
| **Purga física en base comercial** | **No implementada (diferida con propuesta)** | No se ejecutó ni habilitó borrado destructivo automático sin autorización expresa del propietario. |

## Dependencia de llaves antiguas en respaldos históricos

- Un respaldo histórico (como `lumaescommercial-prep-20261217-155000.box` o el del 20 de diciembre) permanece cifrado con el llavero activo en la fecha de su exportación.
- Por ello, las llaves anteriores retiradas en futuras rotaciones activas **no deben destruirse** mientras el propietario necesite conservar la capacidad de rehidratar respaldos históricos anteriores a la rotación; permanecen custodiadas fuera del equipo según el procedimiento `H-07`.

## Propuesta separada para futura purga física controlada (no ejecutada)

Cuando el propietario decida habilitar limpieza física automática de diagnósticos vencidos en base viva (sin afectar `api_audit` ni respaldos históricos):
1. Limpiar exclusivamente el campo `scope = NULL` (no eliminar la fila `flows` ni su `status`/`reason`/`updated`) cuando `status = 'rejected'` y `updated <= now() - interval '7 days'`.
2. Registrar en `journal` únicamente el conteo agregado anonimizado de filas nulificadas.
3. No ejecutar sobre respaldos existentes en `D:\RespaldosLumaes\` ni antes de contar con autorización expresa en fase dedicada.
