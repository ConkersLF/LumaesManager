# Evaluación y verificación de política candidata en `PREPARACION` (Sección 21)

## 1. Política activa actual en repositorio y producción

- En `D:\Desarrollo\LumaesManager`, `$id3c` deja `LUMAES_IDENTITY_REVIEW` desactivada (**política clásica estricta**).
- En `lumaescommercial` (detenido en `:2a`), la política experimental tampoco está activada.

## 2. Alternativa A recomendada por coordinación (aún NO autorizada)

- **Alcance de la Alternativa A:** Preparar el despliegue con ambos overlays `@($id3c, $rev3c)` en `PREPARACION` (`LUMAES_IDENTITY_REVIEW=candidate-3c` simétrico en `api` y `egress`), manteniendo `read` + `write` + `offline_access` o URN granulares de Mercado Libre de `2` segmentos (`read-only` / `read-write`) únicamente para **identificar al vendedor** y custodiar credenciales en estado **`held` restringido** (`IDENTITY_VALIDATED_SCOPE_REVIEW_REQUIRED`, `capabilities = []`).
- **Riesgo de un nuevo `scope_unexpected`:** Si Mercado Libre devuelve en producción URN con guiones bajos (`orders_v2`), diferente número de segmentos o namespaces globales (`urn:global:...`), la Alternativa A volverá a rechazar en `POST /oauth/token` (protegiendo la custodia sin habilitar consumidores).
- **Información recuperable en `scope-review.cjs` / `--held`:**
  - Métricas estructurales (`summary()`), literales exactos permitidos (`names`) y variantes URN sintácticas no sensibles (`variants`) durante `7` días.
  - Permanecen **irreversibles mediante HMAC** (`fingerprints`) los tokens opacos, cadenas con alta entropía/dígitos `>= 6`, o prefijos `urn:mp:`/`payments`.
- **Bloqueo técnico adicional antes de pasar de `PREPARACION` a `AUTORIZACION_PUNTUAL`:** La verificación de la Sección 9 identificó que [`CloseAuthWindow`](../../../../scripts/commercial-control.ps1) debe corregirse antes de abrir cualquier ventana OAuth real (ver [`conciliacion-consumo-api.md`](conciliacion-consumo-api.md)).

No se implementó la Alternativa B ni se activó `$rev3c` en `lumaescommercial`.
