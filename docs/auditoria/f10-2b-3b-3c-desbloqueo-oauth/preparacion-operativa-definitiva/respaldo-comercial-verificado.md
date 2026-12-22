# Respaldo comercial verificado (`Sección 26`)

## 1. Respaldo nuevo generado y verificado tras recuperar PostgreSQL

Con autorización del propietario tras constatarse la pérdida de clave del respaldo histórico del `20` de diciembre, se generó y verificó privadamente un nuevo respaldo cifrado desde el PostgreSQL comercial recuperado utilizando exclusivamente la imagen candidata `lumaescommercial:3c-close-01` (`$close3c`):

- **Ruta nueva (sin sobrescribir históricos):** `D:\RespaldosLumaes\lumaescommercial-prep-20261221-recup.box` (`1881` bytes, `2026-12-21T20:10:17-06:00`).
- **Llave independiente:** generada privadamente por el propietario mediante `GenerateKey`, trasladada fuera de `D:\RespaldosLumaes\` hacia `C:\Users\Conkers\.lumaes-custodia\KeyLumaesManager-20261221.txt` (`133` bytes).
- **Resultado de `Backup` + `Verify` automáticos (`commercial-backup.ps1`):**
  `Respaldo cifrado exportado y verificado: D:\RespaldosLumaes\lumaescommercial-prep-20261221-recup.box (restored restore_8612bb98a1fb675e 0 0 format=2 schema=37Uij2VTEub9 mode=PREPARACION gen=1 deferred=true, bytes=1881)`
- **Propiedades verificadas:** formato `2`, `installation.id` coincidente, generación `1`, `PREPARACION`, `deferred=true`, `0` flujos, `0` avisos, cero activación comercial y sin ejecutar `Rehydrate` sobre producción.

## 2. Respaldo final de Etapa 2 pendiente

Una vez resuelto `HALLAZGO-OP-01` y ejecutados posteriormente (con autorización expresa) `InstallClientSecret`, `AddEgress` y la configuración de Etapa 2, deberá generarse y verificarse un nuevo `.box` separado en `D:\RespaldosLumaes\` (`deferred=false`, con `auth_windows`/`guard_v3`) y confirmarse su resguardo externo separado antes de cerrar la preparación definitiva.
