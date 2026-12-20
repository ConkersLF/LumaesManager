# Validación visual en Chromium

## Inventario de capturas saneadas

Todas las capturas se generaron sobre Chromium headless dentro del contenedor aislado `lumaaudit155-browser:test` con datos exclusivamente sintéticos (`lumaes_test`):

| Captura | Escenario validado | Viewport | Tamaño | Archivo |
|---|---|---|---|---|
| **Estado sin actividad** | Perfil `empty`: KPIs en `0`, `Sin datos`, postura `PREPARACION`, `Límite del proveedor: no acreditado` y estados vacíos explícitos en tabla y gráficas. | `1366x768` | `288,826 B` | [01-sin-actividad-escritorio.png](capturas/01-sin-actividad-escritorio.png) |
| **Actividad sintética** | Perfil `normal` (`last30`): conciliación de `12` externas, `7` `2xx` (`2` con rechazo local), `5` errores HTTP, `3` bloqueadas, `2` inciertas, 5 gráficas y tabla completa de 11 columnas sin recorte. | `1366x768` | `639,940 B` | [02-actividad-sintetica-escritorio.png](capturas/02-actividad-sintetica-escritorio.png) |
| **Vista móvil adaptable** | Perfil `normal` (`last30`): cero desplazamiento horizontal (`scrollWidth <= innerWidth`), tarjetas adaptables para endpoints e historial de eventos. | `390x844` | `671,796 B` | [03-actividad-sintetica-movil.png](capturas/03-actividad-sintetica-movil.png) |
| **Estado con errores HTTP** | Filtro aplicado `Clasificación = Error proveedor (5xx)`: visualización focalizada de `HTTP 500` y `HTTP 503` sin alterar totales globales ni duplicar consumo. | `1366x768` | `439,446 B` | [04-errores-http-escritorio.png](capturas/04-errores-http-escritorio.png) |
| **Resultados inciertos** | Filtro aplicado `Clasificación = Resultado incierto`: aislamiento visual de `upstream_timeout` (`3,502 ms`) y `transport_error` (`980 ms`) marcados como `egress_uncertain`. | `1366x768` | `436,093 B` | [05-resultados-inciertos-escritorio.png](capturas/05-resultados-inciertos-escritorio.png) |

## Defectos visuales detectados y corregidos

1. **Pérdida de barras y llaves en rutas normalizadas:** `sanitizeUiEndpoint` delegaba en `sanitizeDisplayToken`, lo que convertía `/oauth/token` en `oauthtoken` y `/messages/packs/{pack}/sellers/{seller}` en `messagespackspacksellersseller`. Se corrigió para conservar `/`, `{` y `}` mientras continúa eliminando query strings y secuencias numéricas de >=6 dígitos.
2. **Recorte horizontal de la tabla de historial a `1366 px`:** El texto largo de rutas y `px-3` desplazaba las columnas `Int.`, `Correlación` y `Motivo / incidencia` fuera de la tarjeta. Se redujo el relleno a `px-2 py-2 text-[11px]`, se habilitó `[overflow-wrap:anywhere]` en rutas y componentes, y se cambió el salto de tabla completa a tarjetas en `xl:` (`>=1280 px`), verificado con aserción automática `scrollWidth <= clientWidth` en `1366x768`.
3. **Recorte en etiquetas de filtros `<select>`:** Al pasar `lg:grid-cols-6` a `lg:grid-cols-4`, los selectores muestran su descripción completa sin truncarse prematuramente.
4. **Nota técnica de captura móvil (`fullPage: true`):** En `03-actividad-sintetica-movil.png`, la barra fija inferior heredada de `AppShell` (`position: fixed`) aparece superpuesta en la cota inicial de `844 px` al exportar la página completa en Playwright; en navegación móvil real permanece fija al pie de pantalla sin obstruir el desplazamiento.

## Matriz visual heredada

Tras la última modificación funcional se ejecutó igualmente [f12-visual.cjs](../../../scripts/f12-visual.cjs) en modo oscuro y claro (`1366x768` y `390x844`): **`results 60 0 52 0`** (`60` comprobaciones visuales aprobadas, `0` errores).
