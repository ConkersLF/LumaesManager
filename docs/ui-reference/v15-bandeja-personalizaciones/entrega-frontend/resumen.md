# Entrega Frontend · UI/UX v15 (`v15-bandeja-personalizaciones`)

## 1. Cambios implementados

Se implementó la nueva pantalla administrativa de **Personalizaciones** en la ruta `/personalizaciones` junto con su integración en la navegación global y móvil de `AppShell`, manteniendo aislamiento estricto de ambientes, operación en modo solo lectura sobre `POST /api/admin/catalog` (`personalizationBoard`) y compatibilidad con las entregas `v01` a `v14`:

- **Nueva ruta `/personalizaciones` con guardas de servidor (`requireAdmin`, `isLabAuthorizedEnv`, `isContractSalesAuthorizedServer`):**
  - En producción (`!isLabAuthorizedEnv()`), responde `404`.
  - Fuera del perfil privado autorizado (`!isContractSalesAuthorizedServer`), muestra una tarjeta informativa bloqueada sin emitir solicitudes a `/api/admin/catalog`.
  - En el perfil privado autorizado (`testing` + `ML_MODE=disabled` + `FRONTEND_TEST=private` + `host=web:3000`), monta `ContractPersonalizationsBoard` acompañado de `loading.tsx`.
- **Navegación global y móvil (`AppShell.tsx` y `apps/web/lib/navigation.ts`):**
  - **Escritorio (`md+`):** se incorporó `Personalizaciones` (`/personalizaciones`) en el grupo **Operación**, inmediatamente después de `Pedidos pendientes` y antes de `Administración` (`Productos y reglas`) y `Sistema` (`Integración Mercado Libre`, `Laboratorio`).
  - **Móvil (`< md`):** barra inferior compacta de 5 ranuras (`Inicio`, `Pedidos`, `Grabados`, `Productos` y botón `Más` con diálogo accesible `#mobile-more-nav` que agrupa `Integración Mercado Libre` y `Laboratorio`, cierre con `Escape` y retorno de foco) sin desbordamiento horizontal incluso en `320px`.
- **Contrato `personalizationBoard` y modelo de estado (`apps/web/lib/personalization-board-contract.ts` y `catalog-contract.ts`):**
  - Carga inicial sin `filters`, orden `desc` (por fecha observada e id interno), `page: 1` y `size: 20`.
  - Filtros combinables en servidor con validación previa en cliente: `sale` (1–30 dígitos positivos sin ceros a la izquierda), `category` (las 16 categorías del motor), `status` comercial en minúsculas, límites de fecha civil en `America/Mexico_City` convertidos mediante `mexicoMidnight` (`from` 00:00 inclusivo, `to` 00:00 del día civil siguiente exclusivo) y sección colapsable **Filtros avanzados** con `item` (`MLM...`), `sku` exacto (con aviso de coincidencia sobre la misma línea junto con `item`), `approval`, `production` efectiva, `incident` booleano y `pendingMessage` booleano.
  - Chips removibles individuales de filtros activos, botón `Limpiar filtros`, ordenamiento servidor (`desc`/`asc`) y paginación servidor (`10`/`20`/`50`). Cualquier cambio de filtro o tamaño reinicia `page` a `1`.
  - **Indicadores globales y franja de unidades:** 6 tarjetas KPI (`Esperando / Listas`, `Por revisar`, `Aprobadas / Liberadas`, `En producción`, `Con incidencia`, `Incompletas`), chips interactivos de las categorías presentes y franja acumulada (`Elegibles`, `Asignadas`, `Completas`, `Liberadas`, `Verificadas`, `Pendientes`, `Incidencias abiertas`) leídos directamente de `indicators` sin recalcular totales por página y preservando `null` como «Desconocido» (sin colapsar a `0`).
  - **Tabla compacta en escritorio, tarjetas responsivas (`< lg`), líneas expandibles y panel lateral de resumen:**
    - Distingue explícitamente estado comercial (`status`) y acreditación de pago (`paid`), `observed` como fecha de observación, cobertura (`assigned / eligible`) frente a suficiencia (`complete / eligible`), y estado físico conservado (`physical`) frente a estado efectivo (`effective`) para órdenes suspendidas o con incidencia concurrente (`86010`, `86011`).
    - Expande líneas adicionales en órdenes multilineales desde la misma fila sin emitir peticiones `N+1`.
    - Panel lateral accesible (`role="dialog"`, `aria-modal="true"`, trampa de `Tab`, cierre con `Escape` y retorno de foco) con copia de ID, resumen completo de cobertura/suficiencia/físico/efectivo/motivos/líneas, consulta bajo demanda estrictamente de solo lectura (`assessmentCurrent` para `WAITING/PARTIAL/INCOMPLETE/UNKNOWN/REVIEW`; `workStatus` + `workMessages` para `READY/APPROVED`; `workStatus` + `workReleases` para producción; sin llamadas en `STANDARD` ni `CANCELLED`, y sin acceder a `replyContent`, `pieceRead` o `pieceList`), y enlaces directos a v08 (`/pedidos/contrato/[external]`) y v13 (`/pedidos/contrato/[external]?vista=personalizacion`) sin pasar parámetro `volver` incompatible.
    - Sin controles de escritura (`pieceSave`, `assessmentSave`, `workApply`) ni pestañas adelantadas de v16–v18.
  - **Manejo de errores y barrera de seguridad:** clasificación explícita de `400`, `401`, `403`, `404`, `409`, `413` (>4096 bytes), `503` (con insignia «Lectura previa no vigente» y botón «Reintentar») y `AbortError`; ante `401`/`403`/invariantes alteradas limpia inmediatamente `data`, `selectedRow` y detalles en memoria.

## 2. Archivos modificados

### Código productivo y pruebas en `apps/web/`
- [navigation.ts](../../../../apps/web/lib/navigation.ts) (nuevo)
- [navigation.test.ts](../../../../apps/web/lib/navigation.test.ts) (nuevo)
- [catalog-contract.ts](../../../../apps/web/lib/catalog-contract.ts) (modificado: se agregó `boardRead` y mensajes HTTP específicos)
- [personalization-board-contract.ts](../../../../apps/web/lib/personalization-board-contract.ts) (nuevo)
- [personalization-board-contract.test.ts](../../../../apps/web/lib/personalization-board-contract.test.ts) (nuevo)
- [AppShell.tsx](../../../../apps/web/components/AppShell.tsx) (modificado: variante `personalizations`, entrada `Personalizaciones` tras `Pedidos pendientes` y menú móvil `Más`)
- [ContractPersonalizationsBoard.tsx](../../../../apps/web/components/ContractPersonalizationsBoard.tsx) (nuevo)
- [page.tsx](../../../../apps/web/app/personalizaciones/page.tsx) (nuevo)
- [loading.tsx](../../../../apps/web/app/personalizaciones/loading.tsx) (nuevo)

### Documentación de entrega en `docs/ui-reference/`
- [README.md](../../README.md) (actualizado con fila `v15-bandeja-personalizaciones`)
- [resumen.md](./resumen.md) (este documento)
- Capturas en `./capturas/`:
  - `01-bandeja-escritorio-1920x1080.png`
  - `02-bandeja-filtros-drawer-1920x1080.png`
  - `03-bandeja-portatil-1366x768.png`
  - `04-bandeja-tableta-820x1024.png`
  - `05-bandeja-movil-390x844.png`
  - `06-movil-menu-mas-390x844.png`
  - `07-movil-estrecho-320x640.png`
  - `08-bandeja-oscuro-1920x1080.png`

## 3. Validaciones ejecutadas y resultados

Todas las validaciones posteriores al último cambio en `apps/web/` se ejecutaron en el entorno aislado `lumaaudit132` (`scripts/audit-f12.ps1 -SubnetId 132 -Development`):

| Validación | Alcance | Resultado |
| --- | --- | --- |
| `audit-f12.ps1 build` | Compilación completa workspace (`packages/*`, Prisma client, `next build` en `apps/web`) y construcción de imágenes Docker `lumaaudit132` / `lumaaudit132-browser` | Aprobado (código 0) |
| `audit-f12.ps1 test` | `pnpm typecheck` (7 proyectos), `eslint apps packages tests` (0 errores / 0 advertencias) y `vitest run` (`36` archivos, `702` pruebas, incluyendo `9` en `personalization-board-contract.test.ts` y `4` en `navigation.test.ts`) | Aprobado (`36/36` archivos, `702/702` pruebas) |
| `audit-f12.ps1 scenarios` | `node /lab/lab.mjs test` sobre escenarios históricos de simulación | Aprobado (`79/79`) |
| `audit-f12.ps1 bff` + `visual` | Sonda BFF HTTP `200/400/404/403/401` y recorrido visual Playwright de no regresión (`1366x768` y `390x844`, claro y oscuro, 15 rutas × 4 combinaciones) | Aprobado (`results 60 0 52 0`, 52 llamadas `/api/admin/` con HTTP 200) |
| Recorrido E2E Chromium real en `/personalizaciones` (perfil `f12`) | Sesión OWNER real contra BFF (`25` llamadas reales, sin interceptación): orden de menú escritorio y 5 ranuras móviles (`Inicio`/`Pedidos`/`Grabados`/`Productos`/`Más`), carga inicial sin `filters`, paginación `50+10` con invariancia de `indicators`, orden `asc`/`desc`, filtro combinado `MLM101 + BAMBU-1 + paid + INCIDENT + incident=true` (`86010`), casos `86002`/`86003`/`86004`/`86011`/`86016`/`86019`, validación local de rango `from > to`, límite UTC `mexicoMidnight`, ausencia de texto privado (`Diseño de prueba`), barrera `401` con limpieza de estado, `Escape` y enlaces v08/v13, además de verificación de no recorte de filtros en `1366x768` | Aprobado (`ok: true`, `0` desbordamientos horizontales y `0` escrituras) |
| Auditoría SQL y WireMock de lectura pura | Conteo antes/después en `BuyerReply` (`136`), `CatalogEvaluation` (`511`), `DecisionRecord` (`289`), `PieceAssessment` (`225`), `PieceAudit` (`576`), `PieceRevision` (`444`), `ReplyAudit` (`754`), `ReplySource` (`244`), `SendAudit` (`794`), `SendIntent` (`134`), `SendKey` (`403`), `WorkEvent` (`574`) y total de peticiones WireMock (`834` antes / `834` después) durante la navegación E2E | Aprobado (`SQL match: True`, `0` mutaciones, `0` egresos) |
| Prueba real de indisponibilidad `503` y recuperación | Detención real de `lumaaudit132-api-1` en caliente durante sesión activa, verificación de alerta `503` e insignia «Lectura previa no vigente», reanudación del servicio y recuperación con botón `Reintentar` | Aprobado (`V15_503_OUTAGE_AND_RECOVERY_OK`) |
| Perfil `empty` (`audit-f12.ps1 empty` + Chromium) | Verificación BFF (`profile empty 0`) y renderizado UI con `0 órdenes encontradas`, KPIs en `0` y mensaje vacío sin errores | Aprobado |
| Restauración `f12` + `audit-f12.ps1 probe` + `stop` | Restauración del perfil privado `f12` (60 ventas), comprobación `F126 BFF OK` y detención limpia conservando volúmenes | Aprobado |

## 4. Diferencias respecto a la referencia visual (`referencia.html` / `referencia.png`)

1. **Datos dinámicos y semántica real del contrato:** la maqueta HTML contenía arreglos ilustrativos estáticos y un filtro simulado en cliente; la implementación productiva consulta `POST /api/admin/catalog` (`personalizationBoard`), delega filtrado/orden/paginación/totales al servidor y preserva `null` como «Desconocido» (visible por ejemplo en `Elegibles`, `Asignadas`, `Completas` y `Pendientes` sobre el perfil `f12` completo al existir una orden ambigua `86005`).
2. **Coherencia con filtros reales del backend en KPIs y tarjetas:** los botones interactivos dentro de las tarjetas KPI y la franja de categorías envían únicamente combinaciones válidas de `BoardFilters` (`category`, `approval`, `pendingMessage`, `incident`) en vez de agrupaciones lógicas no soportadas por el servidor (`OR` entre múltiples estados).
3. **Panel lateral enriquecido de solo lectura:** el drawer mantiene la estructura visual de la referencia pero separa explícitamente cobertura vs suficiencia, estado físico conservado (`row.physical`) vs estado efectivo (`row.effective`), motivos (`row.reasons`) y consulta bajo demanda por categoría (`assessmentCurrent` / `workStatus` / `workMessages` / `workReleases`) además de enlaces directos a `/pedidos/contrato/[external]` y `?vista=personalizacion`.
4. **Barra de filtros en `1366px`:** debajo de `2xl` (`< 1536px`), los botones `Filtros avanzados`, `Aplicar` y `Limpiar filtros` se agrupan en una segunda línea alineada dentro del formulario para evitar recorte en pantallas portátiles (`1366x768`), conservándose en una sola fila en `1920x1080`.
5. **Menú móvil (`390x844` y `320x640`):** el quinto botón `Más` abre un diálogo modal compacto sobre el área inferior que expone los módulos de sistema (`Integración Mercado Libre` y `Laboratorio`) preservando objetivos táctiles mínimos de `44px`.

## 5. Capturas de evidencia

### Escritorio (`1920x1080`)
![Bandeja de personalizaciones en escritorio 1920x1080](./capturas/01-bandeja-escritorio-1920x1080.png)

### Filtros avanzados, chips y panel lateral de resumen (`1920x1080`)
![Filtros avanzados y panel lateral de resumen en 1920x1080](./capturas/02-bandeja-filtros-drawer-1920x1080.png)

### Portátil (`1366x768`)
![Bandeja de personalizaciones en portátil 1366x768](./capturas/03-bandeja-portatil-1366x768.png)

### Tableta (`820x1024`)
![Bandeja de personalizaciones en tableta 820x1024](./capturas/04-bandeja-tableta-820x1024.png)

### Móvil (`390x844`) y menú `Más`
![Bandeja de personalizaciones en móvil 390x844](./capturas/05-bandeja-movil-390x844.png)
![Menú móvil Más desplegado en 390x844](./capturas/06-movil-menu-mas-390x844.png)

### Móvil estrecho (`320x640`)
![Vista móvil estrecha 320x640 sin desbordamiento](./capturas/07-movil-estrecho-320x640.png)

### Tema oscuro (`1920x1080`)
![Bandeja de personalizaciones en tema oscuro](./capturas/08-bandeja-oscuro-1920x1080.png)

## 6. Problemas detectados y resueltos durante la iteración

- En la primera inspección visual en `1366x768`, la grilla original de 8 columnas horizontales en la tarjeta de filtros superaba el ancho interior disponible entre el menú lateral y el contenedor (`overflow-hidden`), recortando parcialmente el botón `Limpiar filtros`. Se ajustó la rejilla para mantener las 5 entradas arriba y envolver la botonera debajo de `2xl`, verificando geométrica y visualmente que no exista recorte alguno en la nueva captura `03-bandeja-portatil-1366x768.png`.
- Se detectó un import no utilizado (`CatalogClass`) en el archivo inicial de contratos v15 durante `eslint` y se eliminó de inmediato antes de la compilación y pruebas finales.

## 7. Limitaciones

- La ruta `/personalizaciones` permanece restringida al perfil privado de testing (`APP_ENV=testing`, `FRONTEND_TEST=private`, `ML_MODE=disabled`, `host=web:3000`); en otros perfiles del laboratorio muestra un estado controlado de módulo no autorizado y en producción devuelve `404`.
- Como se indicó en la documentación de `F12.6`, no existe búsqueda libre por nombre o texto privado de comprador en esta bandeja agregada.
- Los enlaces desde el panel lateral hacia `v08` y `v13` (`/pedidos/contrato/[external]` y `?vista=personalizacion`) omiten `?volver=` porque `parseSafeContractReturnHref` en `contract-sales.ts` acota el retorno exclusivamente a `/pedidos`; modificar ese validador queda fuera de alcance por corresponder a `v08`.
- Las verificaciones de navegador se ejecutaron con Chromium aislado dentro de la red privada Docker de `lumaaudit132`, sin abrir puertos hacia el host ni modificar servicios habituales.

## 8. Recomendaciones para futuras iteraciones

- **v16 / v17 / v18:** integrar pestañas o rutas secundarias desde `/personalizaciones` (o acciones dedicadas por orden) para edición de planes (`pieceSave` / `piecePreview`), guardado de suficiencia (`assessmentSave`) y transiciones de taller (`workApply`), reutilizando los helpers de solo lectura ya definidos en `personalization-board-contract.ts`.
- Valorar ampliar en una futura iteración el validador de retorno seguro `parseSafeContractReturnHref` (en común entre `v08`, `v13` y `v15`) si se desea regresar automáticamente a `/personalizaciones` preservando los filtros aplicados.

## 9. Pendientes de backend

- No se realizaron cambios en backend, BFF, contratos compartidos, Prisma, Worker, scripts de infraestructura ni configuración de Mercado Libre; se conservaron intactos los cambios locales previos de `F12.6`.
- El contrato `BoardQuery` no contempla actualmente filtro compuesto `OR` para agrupar en servidor múltiples categorías bajo un único clic de `En producción` o `Por revisar` (`REVIEW` + `SUSPENDED` + `pendingMessage`), ni un parámetro de retorno dedicado hacia `/personalizaciones` en `parseSafeContractReturnHref`.
