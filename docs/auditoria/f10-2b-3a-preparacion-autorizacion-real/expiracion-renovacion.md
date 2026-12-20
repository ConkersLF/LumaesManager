# Expiración de tokens y preparación para renovación controlada

## 1. Contrato temporal observado y documentación oficial

- **Duración de `access_token` de Mercado Libre:** típicamente **`21 600` segundos (`6` horas)** según documentación oficial vigente de Mercado Libre México (`expires_in: 21600`, con cota superior validada en `oauth.cjs` de `<= 86 400` s y cálculo local `expires = Date.now() + token.expires_in * 1000` dentro del sobre cifrado `v2.k1`).
- **`refresh_token` (`TG-...`):** emitido junto con el primer intercambio cuando `offline_access` está activo y habilitado en DevCenter; la ventana de vigencia del `refresh_token` para renovación es finita (documentada por Mercado Libre hasta `6` meses de vida / consumo único al usarse).
- **Estado actual de renovación en `F10.2B.3A` y `F10.2B.3B`:** `grant_type=refresh_token` permanece **bloqueado a propósito** en `egress.cjs` (`blockReason='refresh_blocked'`) porque en la primera autorización únicamente se autoriza validar identidad y retener custodia inicial sin operación continua.

## 2. Implicación operativa entre fases

- **No asumir vigencia indefinida del `access_token`:** transcurridas ~6 horas desde que el propietario complete el primer OAuth futuro (`F10.2B.3B`), el `access_token` almacenado en cuarentena habrá expirado para llamadas `GET /users/me` posteriores.
- **No activar renovación todavía:** mientras la plataforma permanezca en `PREPARACION` con cero operaciones comerciales posteriores al enlace inicial, **no** se requiere ningún trabajador periódico de renovación y mantener `refresh_blocked` minimiza la superficie de ataque.
- **Handoff para renovación controlada futura:** cuando se autorice avanzar más allá de la custodia inicial (ej. fase de lectura controlada), deberá habilitarse explícitamente una nueva política acotada de rotación para `grant_type=refresh_token` (persistiendo el nuevo par `{ access, refresh }` atómicamente sobre el registro cifrado `v2.<kid>` antes de descartar el `refresh_token` previo de un solo uso).
