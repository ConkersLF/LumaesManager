# Conciliación de consumo API y auditoría focalizada del cierre (Secciones 9 y 23)

## 1. Presupuesto comercial externo en esta actividad

- **Solicitudes reales enviadas a Mercado Libre:** **`0`** (`POST /oauth/token = 0`, `GET /users/me = 0`, `refresh_token = 0`, API operativa = `0`).
- **Sondas mTLS locales (`GET /__policy_status`):** evaluadas únicamente en pruebas sintéticas aisladas (`run-e2e-rem02.ps1` y Vitest); en `lumaescommercial` no se abrió ningún contenedor ni ventana.

## 2. Comprobación focalizada de hallazgos residuales (Sección 9)

La inspección directa del código efectivo reveló el estado de cada punto de la Sección 9:

| Aspecto revisado | Resultado observado | Verificación exacta |
| :--- | :--- | :--- |
| Protección contra uso accidental de imágenes antiguas | **Verificada** | Los 3 `.ps1` comparan imágenes resueltas y bloquean `:2a` salvo `-AllowLegacy2A` (prohibido ante contenedores candidatos). |
| Herramientas administrativas coherentes | **Verificada** | `$id3c` asigna `lumaescommercial:3c-identity-remediacion-02` a `provision`, `migrate`, `api`, `egress`, `web`, `proxy`, `receiver`. |
| Simetría de configuración y bloqueo previo al presupuesto | **Verificada** | `egress.cjs` verifica simetría antes de `consume_egress_call`; `oauth.cjs` valida antes de `begin()` y pre-canje; `OpenAuthWindow` valida antes de `open-auth` y tras recrear por mTLS `/__policy_status`. |
| **Comportamiento de `CloseAuthWindow` cuando `pendingReconciliation=true` y operaciones en vuelo** | **DEFECTO RESIDUAL BLOQUEANTE ANTES DE OAUTH REAL** | **`scripts/commercial-control.ps1:250-267`**: tras esperar como máximo `5 x 2 s = 10 s` por `inFlightExchanging > 0` (tiempo menor que `callApiInternal` `17000` ms, `proxy` `18500` ms y umbral `30` s), **ejecuta incondicionalmente `up -d --no-deps --force-recreate --wait egress api web` en la línea 260**, destruyendo contenedores activos y el vínculo en memoria `boundTokens` de `egress` aunque `inFlightExchanging` siga `> 0`, emitiendo solo `Write-Warning` al final con código de salida `0`. Adicionalmente, **`EgressDown` (líneas 202-207)** tampoco verifica `inFlightExchanging > 0` antes de detener `egress`. |
| **Correspondencia de contadores con ventana y flujo (`admin.cjs:188`)** | **Limitación de granularidad** | `unreconciledTokenWindows` verifica `NOT EXISTS (SELECT 1 FROM flows f WHERE f.generation=aw.generation AND f.status='held')` a nivel de **generación** en lugar de correlacionar ventana y flujo específico: una ventana determinísticamente `rejected` (`token_calls=1`, `held=0`) marca falsamente `pendingReconciliation=true` si no hay otro `held` previo, mientras una `held` anterior en esa generación ocultaría un nuevo `uncertain` posterior (`unreconciled=0`). |

## 3. Decisión técnica exigida por la Sección 9

De conformidad con: *"Si existe un defecto que pueda causar pérdida de credenciales, documenta el bloqueo y detén la promoción"*:
- **Bloqueo registrado antes de promover a `AUTORIZACION_PUNTUAL` / `F10.2B.3B.4`:** Antes de autorizar cualquier ventana puntual futura, se requiere una especificación puntual para corregir [`scripts/commercial-control.ps1`](../../../../scripts/commercial-control.ps1) (impedir `--force-recreate egress api web` y `EgressDown` cuando `inFlightExchanging > 0`, devolviendo error bloqueante explícito tras el sondeo si persiste tráfico en vuelo, e impedir confundir una advertencia `pendingReconciliation=true` con cierre limpio) y precisar el conteo `unreconciledTokenWindows` en [`infrastructure/commercial/admin.cjs`](../../../../infrastructure/commercial/admin.cjs).
- En observancia estricta de la Sección 9 (*"No modificar funcionalmente los componentes durante esta actividad sin una especificación posterior"*), no se modificó el código de dichos scripts ni módulos.
