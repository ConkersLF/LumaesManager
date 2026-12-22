# Estado de línea base previo a esta remediación

## Referencia de repositorio e historial

- **Ruta del proyecto:** `D:\Desarrollo\LumaesManager`
- **Rama activa:** `main`
- **Commit histórico de referencia:** `49421b6`
- **Checkpoint comercial histórico:** `checkpoint-f10-2b-prepublicacion-comercial` (`d663dafeca42dd5b4b6214a7779bf5c6a30de5d3`)
- **Artefactos previos conservados sin alteración:** [`auditoria-independiente-3c/`](../auditoria-independiente-3c/resumen.md) (`Decisión técnica: APROBADA CON OBSERVACIONES` · `Decisión comercial: NO-GO COMERCIAL`) y `11` etiquetas históricas.

## Evolución cuantitativa de la línea base de pruebas

| Hito | Archivos Vitest | Total Vitest | Alcance y condiciones |
| :--- | :---: | :---: | :--- |
| **Anterior al formateo (histórico)** | `44` | `811` | `79` escenarios WireMock, `60` controles visuales Chromium, `13` POSIX, `18` migraciones Prisma. |
| **Recuperación Codex (`49421b6`)** | `44` | `819` | Reconstrucción sintética `3C` (+8 pruebas sobre `811`), build/typecheck/lint, `79` WireMock, `60` visuales, `13` POSIX. |
| **Auditoría independiente (`auditoria-independiente-3c`)** | `45` | `825` | +6 pruebas negativas independientes en `oauth-granular-audit-3c.test.ts`; `213` ejecutadas directamente y `612` heredadas. |
| **Remediación actual (`remediacion-auditoria-3c`)** | `45` | Ver [`resultados-regresion.md`](resultados-regresion.md) | Ampliación a `8` pruebas en `oauth-granular-audit-3c.test.ts`, imagen comercial separada `13/13` POSIX, pruebas `lumaremed3c` y regresión completa post-cambios. |

## Esquema de base de datos e infraestructura inicial

- `18` migraciones Prisma y extensiones SQL operativas `f131.sql`, `f132.sql` y `f1371a.sql` intactas.
- Unidad `D:` verificada desbloqueada en host Windows (`NTFS OK`).
- Entornos activos al iniciar: `lumaescommercial` (`running(7)`, `PREPARACION`, `0` puertos al host, `10` volúmenes, `egresskey` inexistente), `lumaui102` (`running(7)`), `lumaaudit155` (`exited(7)`), `lumaes-manager-test-f03` (`exited(7)`), además de pilas ajenas `guacamole`, `jboss` y `postgresql`.
