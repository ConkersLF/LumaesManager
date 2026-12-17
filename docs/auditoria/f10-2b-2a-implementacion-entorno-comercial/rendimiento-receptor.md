# F10.2B.2A · Rendimiento del receptor comercial

Mediciones tomadas directamente sobre el receptor definitivo en ejecución (`proxy` → `receiver` → `postgres` en `lumb2aprivate`, protocolo TLS 1.2+ con mTLS interno y durabilidad PostgreSQL `fsync=on`, `synchronous_commit=on`, `full_page_writes=on`, sin depender de Redis).

## Ensayo principal (`scripts/commercial-trial.cjs` posterior al último cambio en `infrastructure/commercial/`)

- **Carga ejecutada:** 100 avisos válidos (`orders_v2`, `payments`, `messages`), entregas duplicadas idempotentes y variantes sintéticas de carga útil tras las rondas iniciales acumuladas de validación.
- **Latencia total HTTPS (`ms` cliente → `proxy` → `receiver` → `postgres` → HTTP 200):**
  - Mediana: `2.504 ms`
  - P95: `3.623 ms`
  - P99: `7.185 ms`
  - Máximo: `13.485 ms`
- **Tiempo de persistencia durable SQL (`sql` dentro de PostgreSQL):**
  - Mediana: `1.234 ms`
  - P95: `1.842 ms`
  - P99: `2.083 ms`
  - Máximo: `11.337 ms`

## Ensayo complementario directo de 100 avisos (`LUMB2A_PROXY_STOP_OK`)

- Latencia HTTPS (`ms`): mediana `2.517 ms`, P95 `3.685 ms`, P99 `4.490 ms`, máximo `19.302 ms`.
- Persistencia SQL (`sql`): mediana `1.238 ms`, P95 `1.829 ms`, P99 `2.270 ms`, máximo `16.069 ms`.

## Estado durable en PostgreSQL (`quarantine.notices`)

Consulta directa en `lumb2aprivate-postgres-1` posterior a los ensayos:

| Tópico | Motivo (`reason`) | Estado (`status`) | Filas conservadas |
|---|---|---|---|
| `orders_v2` | `unverified` | `hold` | 406 |
| `orders_v2` | `missing-id` | `hold` | 10 |
| `orders_v2` | `variant` | `hold` | 5 |
| `messages` | `unverified` | `hold` | 6 |
| `payments` | `unverified` | `hold` | 3 |
| **Total acumulado** | — | **`hold`** | **430** |

- Impactos duplicados acumulados (`SUM(duplicates)`): `159` (absorbidos con HTTP `200` sin perder eventos distintos del mismo recurso).
- Rechazos de protocolo/formato/alcance validados fuera de `notices`: `400`, `413` (> 8192 bytes), `414`, `415`, `404` (ruta/host ajeno), `503` (con PostgreSQL detenido) y reanudación con HTTP `200` al restablecer PostgreSQL (y sin degradación cuando Redis estuvo detenido).

## Alcance y no extrapolación

- La documentación oficial vigente de Mercado Libre exige responder en menos de 500 ms (límite máximo ampliado documentado en reintentos de plataforma). Los `3.623 ms` (P95) locales dejan amplio margen de procesamiento interno, pero **no deben extrapolarse** como latencia total de Internet ni a través de Cloudflare Tunnel.
