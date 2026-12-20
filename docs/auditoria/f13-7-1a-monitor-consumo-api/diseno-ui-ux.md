# Diseño UI/UX y adaptabilidad móvil

## Ubicación e identidad visual

El monitor se integró como cuarta pestaña (`Consumo API`, parámetro `?vista=consumo`) dentro de la vista administrativa existente `Integración Mercado Libre` en [MercadoLibreIntegrationHub.tsx](../../../apps/web/components/MercadoLibreIntegrationHub.tsx), conservando:

- Paleta cromática y variables CSS de Lumaes Manager (`--bg-surface`, `--bg-elevated`, `--border-subtle`, `--accent`, `--lumaes-orange`, `--num-red`, `--num-amber`, `--num-blue`).
- Botonera compartida con patrón ARIA completo (`role="tablist"`, `role="tab"`, `aria-selected`, `aria-controls="ml-tabpanel"`, navegación por teclado `ArrowLeft`/`ArrowRight`/`Home`/`End`, lectura segura de pestaña mediante `parseSafeIntegrationTab` en [integration-monitor.ts](../../../apps/web/lib/integration-monitor.ts)).
- Cero botones operativos dentro del panel `Consumo API`: la única acción global de la página es `Actualizar consulta` de solo lectura.

## Estructura de pantalla y agrupación

1. **Franja de advertencia informativa:** Indica `Solo informativo · Solo lectura`, `Datos sintéticos de laboratorio (lumaes_test)`, `Cero operaciones comerciales · Zona America/Mexico_City` y ausencia de llamadas a Mercado Libre.
2. **Estado de integración y cuota del proveedor:** Tarjeta de solo lectura con modo (`PREPARACION`), autorización (`Integración no autorizada`), custodia (`Ausencia de tokens custodiados (0)`), mediador (`Mediador detenido`), incidencia OAuth pendiente (`Pendiente (scope_unexpected)` o `Sin incidencia activa`), y tarjeta de cuota fija con **`Límite del proveedor: no acreditado`**.
3. **Distribución temporal y filtros:** Grupo accesible de 6 períodos predefinidos (`Hoy`, `Ayer`, `Últimos 7 días`, `Últimos 30 días`, `Mes actual`, `Personalizado`), ventana activa visible en `America/Mexico_City` con su intervalo UTC exacto, y filtros de detalle (`Componente`, `Clasificación`, `Método`, `Código HTTP`).
4. **Indicadores principales (KPIs):** Rejilla compacta de 8 tarjetas (`2` columnas en móvil, `3` en tableta, `4` en escritorio) cubriendo los 13 indicadores más última operación observada y nota explícita de conciliación.
5. **Consumo por endpoint normalizado:** Tabla completa en `md+` y tarjetas adaptables en móvil (`<768 px`), preservando rutas parametrizadas (`/oauth/token`, `/orders/{id}`, `/messages/packs/{pack}/sellers/{seller}`).
6. **Comportamiento visual y latencias (5 gráficas):** Implementadas en [ApiUsageCharts.tsx](../../../apps/web/components/ApiUsageCharts.tsx) sin librerías pesadas externas:
   - `Consumo por día (America/Mexico_City)` (barras apiladas hasta 14 días visibles).
   - `Consumo por endpoint normalizado` (barras comparativas de confirmadas vs. bloqueadas/inciertas).
   - `Distribución de códigos HTTP y resultado` (incluyendo conteo con rechazo local en `2xx`).
   - `Evolución de latencias externas (ms)` (gráfica SVG `Promedio vs. P95` únicamente sobre respuestas confirmadas).
   - `Desglose de operaciones bloqueadas, inciertas y rechazos locales`.
   Cada gráfica muestra un estado explícito de ausencia de datos cuando el filtro o período carece de muestras.
7. **Historial detallado paginado:** Soporta tamaño de página `10`, `20` o `50` y botones `Anterior`/`Siguiente`. En escritorios `xl+` (`>=1280 px`, verificada a `1366 px` sin recorte horizontal tras ajustar padding y `[overflow-wrap:anywhere]`) despliega tabla tabular de 11 columnas; en móvil y tableta (`<1280 px`) renderiza tarjetas apiladas legibles.
8. **Accesibilidad:** Región `aria-live="polite"`, foco programático sobre encabezados de error, contraste comprobado en modo claro y oscuro, controles `>=38 px` de alto y cero desbordamiento horizontal (`scrollWidth <= innerWidth`) en `1366x768` y `390x844`.
