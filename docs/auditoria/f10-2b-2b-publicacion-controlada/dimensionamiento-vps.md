# F10.2B.2B · Dimensionamiento estimado para las 4 etapas y evaluación del VPS (4 vCPU / 8 GB / 100 GB NVMe)

> **Distinción explícita:** las cifras base de contenedores provienen de mediciones reales en el equipo actual ([consumo-recursos.md](file:///D:/Desarrollo/LumaesManager/docs/auditoria/f10-2b-2b-publicacion-controlada/consumo-recursos.md)); las proyecciones por etapa incorporan margen operativo, buffers de PostgreSQL/WAL, copias de respaldo locales temporales y picos de compilación (**estimaciones de ingeniería, no mediciones comerciales en producción**).

## 1. Matriz de estimación separada por etapa evolutiva

| Etapa | Componentes activos | RAM estimada (trabajo / con margen) | CPU requerida (reposo / picos) | Almacenamiento recomendado |
|---|---|---|---|---|
| **1. Entorno comercial inicial (`PREPARACION` y `F10.2B.3`)** | `postgres`, `redis`, `api`, `web` (cuarentena), `receiver`, `proxy`, `connector` (`cloudflared`) | `~175 MiB` medidos en reposo+`cloudflared`; con picos/SO/límites cgroups: **1.5–2.0 GB RAM** | **1–2 vCPU** (picos breves en TLS/scrypt/build) | **15–20 GB SSD** (imágenes `2.4 GB` + caché build + `notices <= 256 MiB` + logs `<= 105 MiB` + SO) |
| **2. Panel administrativo completo (`UI v01–v18`)** | Reemplazo gradual hacia `web` Next.js (`~135 MiB`), `api` Fastify/Prisma (`~125–146 MiB`), `postgres` (`128–512 MiB` con `shared_buffers`), `redis`, `receiver`, `proxy`, `connector`, `egress` dedicado | `~550–700 MiB` working set de app; con PostgreSQL cache + Next SSR + SO: **3.0–4.0 GB RAM** | **2–3 vCPU** (compilaciones y concurrencia SSR) | **30–40 GB SSD/NVMe** (histórico comercial proyectado, adjuntos de referencia, respaldos escalonados) |
| **3. Automatización `F13` (`f131` / `f132` + colas)** | Todo lo anterior + `worker` BullMQ (`~50 MiB` base por instancia), consumidores autónomos de ventas, cron/renovador OAuth, `egress` | **4.5–5.5 GB RAM** bajo carga sostenida y colas | **3–4 vCPU** sostenidas ante reintentos cifrado/firma Ed25519 y DB | **50–70 GB NVMe** (histórico operativo `SalesNotice`, `WorkEvent`, recibos, auditoría y rotación de snapshots) |
| **4. Operación permanente madura (24/7 con reconstrucciones locales)** | Pila completa + rebuilds Docker in-place (`next build` / `vitest`) sin detener tráfico ni agotar memoria | **6.0–7.5 GB RAM** recomendados (margen `>1.5 GB` libre para SO y page cache) | **4 vCPU** dedicadas | **80–100 GB NVMe** (imágenes activas/anteriores durante rollover + WAL + logs + backups staging cifrados) |

## 2. Evaluación objetiva del VPS objetivo (Alternativa B: `4 vCPU`, `8 GB RAM`, `100 GB NVMe`, x86-64 Ubuntu 24.04 LTS)

- **CPU (`4 vCPU` x86-64):** **Adecuada y holgada** para las 4 etapas. La arquitectura `x86-64` mantiene paridad binaria completa con las imágenes actuales de Docker Desktop (`linux/amd64`), evitando emulación o recompilación ARM64 en transición.
- **Memoria (`8 GB RAM`):** **Adecuada para todas las etapas**, cubriendo cómodamente el working set completo estimado incluso con PostgreSQL `shared_buffers = 1–2 GB`, compilaciones Next.js 16 y picos simultáneos de webhooks + BullMQ, siempre que no se co-aloquen suites completas pesadas de desarrollo (`lumaaudit*`, `jboss81`) en el mismo VPS de producción.
- **Almacenamiento (`100 GB NVMe`):** **Adecuado con buena holgura** siempre que exista política de retención en `logs` (`max-size: 5m`), rotación de imágenes huérfanas tras despliegues y exportación de respaldos cifrados **fuera del VPS** (sin acumular archivos de backup indefinidamente en el disco local).

## 3. Veredicto frente al informe previo (`F10.2B.2A.1`)

- El mínimo previo (`2 vCPU / 4 GB RAM / 20 GB SSD`) sigue siendo válido **exclusivamente** para la **Etapa 1** (`PREPARACION` y arranque puntual de `F10.2B.3`).
- Las especificaciones elegidas por el propietario para la futura **Alternativa B** (`4 vCPU / 8 GB RAM / 100 GB NVMe`) cubren correctamente la evolución completa hasta operación permanente, por lo que **no requiere ajuste al alza** en esta etapa. (No se contrató ni provisionó ningún servidor.)
