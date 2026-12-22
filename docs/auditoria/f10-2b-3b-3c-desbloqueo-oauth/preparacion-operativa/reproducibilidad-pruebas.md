# Reproducibilidad de pruebas y estado de conservación de arneses (Sección 6)

## 1. Inventario verificado en disco

| Artefacto comprobado | Ubicación efectiva | Bytes | ¿En repositorio Git? | Reproducibilidad futura |
| :--- | :--- | :--- | :--- | :--- |
| `scripts/verify-identity-3c.cjs` | `D:\Desarrollo\LumaesManager\scripts\verify-identity-3c.cjs` | `4678` (SHA-256 `680D284AC0A57E626E1FD05C61ADF707071F22A4AF6AD9EB483F9524C8605985`) | **Sí** (archivo nuevo en repositorio) | Directamente reproducible dentro de cualquier contenedor PostgreSQL 18 + imagen candidata |
| `run-e2e-rem02.ps1` | `C:\Users\Conkers\.gemini\antigravity\brain\5e7e1c22-3b22-41c7-861f-a34d59e29c47\scratch\run-e2e-rem02.ps1` | `9127` | **No** (scratch efímero de sesión) | Limitación: si se depura la carpeta de sesión fuera del repo, el arnés integral mTLS completo dejaría de estar en Git; debe promoverse explícitamente o reescribirse si se exige permanencia en repositorio |
| `lab-harness-rem02.cjs` | `C:\Users\Conkers\.gemini\antigravity\brain\5e7e1c22-3b22-41c7-861f-a34d59e29c47\scratch\lab-harness-rem02.cjs` | `22891` | **No** (scratch efímero de sesión) | Misma limitación: existe actualmente en scratch local, no en `D:\Desarrollo\LumaesManager` |

## 2. Pruebas permanentes sí versionables sin dependencia scratch

- Suite Vitest completa (`46` archivos / `837` pruebas en `apps/`, `packages/`, `tests/`, incluidas `oauth-candidate-audit-3c.test.ts` y `oauth-granular-audit-3c.test.ts`).
- `infrastructure/commercial/verify-provision.test.cjs` (`13` controles POSIX).
- Catálogo WireMock `infrastructure/mock-mercadolibre` (`79` escenarios vía `node /lab/lab.mjs test`).
- `scripts/verify-identity-3c.cjs`.

No se repitieron las `837` pruebas Vitest, los `79` escenarios ni las `60` visuales al no haber cambios funcionales en esta sesión (Sección 25).
