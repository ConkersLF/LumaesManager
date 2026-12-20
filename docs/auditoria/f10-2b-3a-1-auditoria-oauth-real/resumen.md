# Resumen ejecutivo · F10.2B.3A.1 (Auditoría focalizada previa a la primera autorización real OAuth)

**Fecha:** 2026-12-17 / 2026-12-18 UTC  
**Repositorio auditado:** `D:\Desarrollo\LumaesManager`  
**Checkpoint de referencia conservado:** `checkpoint-f10-2b-prepublicacion-comercial` -> commit `d663dafeca42dd5b4b6214a7779bf5c6a30de5d3` (árbol `63a0f9552b0d13a8f459d89bc6a62f5c1dae65dd`)  
**Alcance:** Revalidación exhaustiva de seguridad, concurrencia, custodia, egreso, respaldo/restauración y procedimiento operativo sobre la preparación OAuth real (`F10.2B.3A`), previa a `F10.2B.3B`.

> [!IMPORTANT]
> **Aclaración de independencia:** Esta revisión corresponde a una **segunda revisión técnica ejecutada por Antigravity** tras transferirse la ejecución de `F10.2B.3A.1` por indisponibilidad temporal de cuota en Codex. **No constituye una auditoría independiente realizada por Codex.**

---

## 1. Decisión final

**Decisión:** **GO** (condicionado al cumplimiento estricto de los prerequisitos operativos documentados en [decision-go-no-go.md](decision-go-no-go.md) y [guia-propietario-definitiva.md](guia-propietario-definitiva.md) antes de abrir `AUTORIZACION_PUNTUAL`).

Todas las deficiencias críticas y altas identificadas durante la auditoría fueron corregidas, reconstruidas en las imágenes Docker (`lumaescommercial:2a`, `lumaaudit141:test`, `lumaaudit141-browser:test`) y verificadas después de la última edición de código sin pruebas omitidas ni aserciones relajadas.

---

## 2. Resumen de hallazgos y correcciones

| Gravedad | ID | Resumen | Estado |
|---|---|---|---|
| **Crítico** *(introducido y resuelto en auditoría)* | `F-C01` | Filtro `WHERE generation=$1` en consulta del rol SQL `panel` (`server.cjs:735`) chocaba con RBAC por columna (`schema.sql:143`) devolviendo HTTP `500` (`42501`). Detectado por la suite viva en Docker (`b3a1synth`). | **Corregido y verificado** |
| **Alto** | `F-A01` | Validación OAuth de `oauth.cjs` no toleraba órdenes permutados ni `offline_access read write` de la doc oficial de Mercado Libre, ni exigía `refresh_token` / validación estricta de desconocidos o duplicados; riesgo de interpretar `scope` externo como permiso interno. | **Corregido y verificado** |
| **Alto** | `F-A02` | Mediador `egress.cjs` sin vinculación estricta entre token devuelto por `POST /oauth/token` y `Bearer` de `GET /users/me`, sin validación completa de las 6 llaves de intercambio / `client_id` / `redirect_uri`, sin `timeout` explícito TLS y sin `try/catch` en `getGrant()` ante caída de PostgreSQL. | **Corregido y verificado** |
| **Alto** | `F-A03` | Ventanas de carrera en `oauth.cjs` / `server.cjs`: expiración de TTL / `CloseAuthWindow` durante `exchanging` podía descartar tokens válidos (`held`); `#btn-revoke` fallaba tras consumirse la ventana (`token_calls=1`); multi-pestaña sobrescribía `grantsBySessionHash`; `ORDER BY` priorizaba `returned` sobre `held` reciente. | **Corregido y verificado** |
| **Alto** | `F-A04` | En `admin.cjs`: `rehydrate` disparaba trigger `changes` duplicando filas en `journal`; `close-auth` no pasaba flujos `exchanging > 30s` a `uncertain`; `stop` no revocaba fila activa en `auth_windows`; `verify`/`rehydrate` no exigían `access` no vacío y `expires` finito en custodia. | **Corregido y verificado** |
| **Medio** | `F-M01` | Producción (`lumaescommercial`) sigue ejecutando contenedores pre-3A (`sha256:dce3dbb91591...`), sin las correcciones de `3A`/`3A.1`. | **Tratado (prerequisito obligatorio en guía F10.2B.3B)** |
| **Medio** | `F-M02` | Ausencia de atomicidad distribuida SQL-red (`consume_egress_call` antes de disparo TLS) y volatilidad del log fallback `stderr` ante caída de PostgreSQL. | **Mitigado y documentado (sin reintento ante `uncertain`)** |
| **Medio** | `F-M03` | La red Docker `egress_wan` es de egreso puenteado: el aislamiento por destino descansa en `egress.cjs` (aplicación) y no en firewall L3/L4 por IP externa. | **Documentado explícitamente** |
| **Bajo** | `F-B01` | Volumen `lumaescommercial_egresskey` existe vacío y con `Labels: null`. Empíricamente no bloquea `AddEgress` (`rc=0`, emite warning `external: true`), pero se recomienda remoción autorizada previa para etiquetas limpias. | **Evaluado y comando seguro documentado** |
| **Bajo** | `F-B02` | Peculiaridades de Windows PowerShell 5.1 con `ErrorActionPreference='Stop'` + `2>$null` y paso string de `-WithWindowsSubnets $false` vía `powershell.exe -File`. | **Documentado en guía operativa** |
| **Informativo** | `F-I01..03` | Banner desactualizado en `commercial-backup-wizard.ps1` (corregido); orden recomendado `InstallClientSecret` -> `AddEgress` para evitar warning de huérfano; compatibilidad de `commercial-backup-wizard.ps1` con entorno activo tras `AddEgress`. | **Corregido / Documentado** |

---

## 3. Evidencia ejecutada tras la última edición de código

Todas las pruebas se ejecutaron **después** de la última modificación funcional en `infrastructure/commercial/server.cjs`:

- **Build monorepo (`lumaaudit141:test`)**: `prisma generate` (v7.10.1) + `pnpm build` (7/7 paquetes, incl. Next.js 16.4.6) -> **PASS** (`0`).
- **Typecheck + Lint**: `pnpm typecheck` y `pnpm lint` -> **PASS** (`0`).
- **Migraciones Prisma**: `18 migrations found`, `Database schema is up to date!` -> **PASS** (`0`).
- **Suite Vitest completa**: **42 archivos / 777 pruebas aprobadas** (incluidas pruebas negativas nuevas de `F10.2B.3A.1`) en `137.91s` -> **PASS** (`0`).
- **Escenarios históricos de laboratorio**: **79/79** (`node /lab/lab.mjs test`) -> **PASS** (`0`).
- **Escenarios OAuth en Chromium real**: **14/14** (`lumaaudit141-browser:test`, `b3a1_browser_audit.cjs`) -> **PASS** (`0`).
- **Comprobaciones POSIX en `tmpfs` aislado (`lumaescommercial:2a`)**: **13/13** (`verify-provision.test.cjs`) -> **PASS** (`0`).
- **Suite sintética de infraestructura Docker (`b3a1synth` y `b3a1rec`)**: Provisión diferida, `AddEgress`/`EgressUp` sin reinicio de `receiver`/`postgres`, RBAC `42501` de `egress_mediator`, mTLS, políticas negativas de egreso, carrera SQL en `consume_egress_call`, `#btn-revoke` posconsumo, flujo multi-pestaña, caída Redis (`200`), caída PostgreSQL (`503` + `api_audit_fallback` en `stderr` sin secretos), `Backup -> Verify -> Rehydrate` (`held=5`, `journalHeld=10` 1:1), volumen `egresskey` sin etiquetas (`rc=0`), conservación de custodia en `EgressDown` y `EmergencyStop` (`stopped=t`, `generation=2`) -> **PASS** (`0`).
- **Verificación no destructiva de `lumaescommercial`**: `VerifyClosed` (`0` puertos publicados, `ML_MODE=PREPARACION`), 7 servicios intactos sin reinicios ni cambios, `lumaescommercial_egresskey` vacío (`Labels: null`).

---

## 4. Índice de entregables

- [hallazgos-seguridad.md](hallazgos-seguridad.md)
- [compatibilidad-scopes.md](compatibilidad-scopes.md)
- [auditoria-egreso.md](auditoria-egreso.md)
- [ventanas-de-carrera.md](ventanas-de-carrera.md)
- [custodia-y-recuperacion.md](custodia-y-recuperacion.md)
- [auditoria-consumo.md](auditoria-consumo.md)
- [verificacion-egresskey.md](verificacion-egresskey.md)
- [revision-reproducible.md](revision-reproducible.md)
- [correcciones-implementadas.md](correcciones-implementadas.md)
- [resultados-pruebas.md](resultados-pruebas.md)
- [guia-propietario-definitiva.md](guia-propietario-definitiva.md)
- [decision-go-no-go.md](decision-go-no-go.md)
- [pendientes.md](pendientes.md)
