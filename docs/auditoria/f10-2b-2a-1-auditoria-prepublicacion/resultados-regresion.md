# F10.2B.2A.1 · Resultados de reconstrucción y regresión completa

Todas las comprobaciones se ejecutaron **después del último cambio funcional** en código y manifiestos, manteniendo intactos los entornos del propietario, las 18 migraciones de Prisma y las extensiones `f131.sql` y `f132.sql`.

| Verificación | Ámbito y comando efectivo | Resultado exacto |
|---|---|---|
| **Reconstrucción imagen comercial** | `docker compose -p lumaescommercial -f infrastructure/docker/compose.commercial.yaml --profile install build provision` + `config --quiet` (`install`, `prepare`, `future`) | **Aprobado** (`0`) |
| **Validación offline Cloudflare Tunnel** | `cloudflared@sha256:4955524a... tunnel --config /etc/cloudflared/config.yml ingress validate` (`--network none`) | **`Validating rules ... OK`** (`0`) |
| **Reconstrucción `lumaaudit141` + Prisma + Build** | `audit-f12.ps1 -Phase compile -SubnetId 141 -Development` (`prisma generate` v7.10.1 + `pnpm -r build` en 7 paquetes incl. `Next.js 16.4.6`) | **Aprobado** (`0`) |
| **Typecheck y Lint** | `frontend-testing.ps1 types` + `lint` (`eslint apps packages tests`) | **Aprobado** (`0`) |
| **Suite automatizada Vitest** | `audit-f12.ps1 -Phase test -SubnetId 141 -Development` | **`Test Files 42 passed (42)`, `Tests 768 passed (768)`** en `133.26s` (`758` base + `7` F10.2B.2A + `3` nuevas F10.2B.2A.1; `0` omitidas/relajadas) |
| **79 escenarios históricos** | `audit-f12.ps1 -Phase scenarios -SubnetId 141 -Development` (`A`..`guia-rechazada`) | **`79` / `79` `PASS`** (`0`) |
| **BFF / Integridad SQL / Probe F12.6** | `seed normal` → `bff` → `check` → `f12` → `probe` | `BFF 200 400 404 403 401 OK`, `Chromium BFF SQL OK normal 54`, `Board 60 50 10 ... F126 BFF OK` |
| **Disponibilidad visual UI v01–v18** | `audit-f12.ps1 -Phase visual -SubnetId 141 -Development` (Playwright `1366`/`390`, `light`/`dark`) | **`results 60 0 52 0`** (60/60 comprobaciones, 52/52 HTTP 200) |
| **Ensayo privado `lumb2aprivate`** | `upgrade_v2`, `commercial-trial.cjs` (TLS `STOP`, `10` SQL negativas `42501`, webhook P95 `4.961 ms`) y `backup`/`verify` formato 2 | **`PASS`** (`notices: 642`, `dup: 179`, `variants: 7`; `restored restore_fa4c7bae84f23a7a 0 536`) |
| **Flujo OAuth subdominios en navegador real Chromium** | Suite aislada TLS SPKI (`manager`, `api`, `demo`, `provider`, proceso separado `egress`, PostgreSQL + Redis) | **`ALL_14_CHROMIUM_OAUTH_SCENARIOS_PASS` + `BRW_EGRESS_AND_API_AUDIT_OK count=10`** |
| **Abuso `missing-id` y recuperación integral** | Ráfaga `60`×`200` + `#61`→`429` + canónico→`200` y `provision restore` + `rehydrate` en 8 volúmenes vacíos | **`RECEIVER_ABUSE_GUARD_429_AND_CANONICAL_200_OK`** + **`FULL_REHYDRATE_RECOVERY_AND_HEALTH_OK`** (`rehydrated quarantine 0 61`) |
