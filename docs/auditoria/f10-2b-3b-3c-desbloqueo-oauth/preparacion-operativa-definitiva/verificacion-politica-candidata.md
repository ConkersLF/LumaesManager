# Verificación de política candidata y Alternativa A (`Sección 24` y `Sección 25`)

- **Estado actual:** **DESACTIVADA (`LUMAES_IDENTITY_REVIEW` ausente / política `strict-classic` vigente) — PENDIENTE DE ETAPA 2.**
- **Comprobación sobre contenedores promovidos:** `api-1`, `web-1`, `proxy-1` y `receiver-1` mantienen `LUMAES_IDENTITY_REVIEW=''` (`VerifyClosed rc=0`, `ML_MODE=PREPARACION`). No se desplegó ni combinó `compose.commercial.identity-3c.review.yaml` (`$review3c`).
- **Pendiente tras completar Etapa 1 + Etapa 2 (`Client Secret` + `AddEgress` + `EgressUp`):**
  1. Solicitar confirmación expresa del propietario sobre **Alternativa A** (usar `candidate-3c` con gramática URN vigente `read-only`/`read-write` y diagnóstico enriquecido, manteniendo `capabilities=[]` y presupuesto `1+1`), informando expresamente:
     - riesgo real de otro rechazo granular si Mercado Libre devuelve scopes fuera de la gramática actual;
     - limitación de valores irreversibles por HMAC;
     - riesgos residuales `CT-01` y `CT-02` y potencial necesidad de conciliación manual si expirara a mitad de canje;
     - límite sintético del laboratorio.
  2. Comprobar simetría mTLS mediante `GET /__policy_status` con `@($close3c, $review3c)` en `PREPARACION` sin abrir `AUTORIZACION_PUNTUAL` y sin solicitudes a Mercado Libre.
