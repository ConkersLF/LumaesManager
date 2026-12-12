# Resultados efectivos • 12 de diciembre de 2026

| Control | Evidencia saneada |
|---|---|
| Imagen sin caché de aplicación | Construcción correcta con lockfile congelado y peers estrictos |
| Generación y compilación | Prisma Client 7.10.1 y pnpm build correctos |
| Base nueva | Seis migraciones completas, seed correcto |
| Base histórica sintética | Cinco finalizadas y una fila SaleOrder. Se aplicó solo admin_auth. Seis finalizadas y misma huella de la fila completa |
| Calidad | pnpm typecheck y pnpm lint finalizaron con código 0 |
| Vitest | 15/15 archivos, 117/117 pruebas, 12.61 s |
| Simulador | 79/79 identificadores PASS contrastados con catalog.json, cero diferencias |
| Aprovisionamiento | Creación del primer administrador activo y verificación de contraseña derivada en la base secundaria |
| Navegador | Chromium completó el recorrido, incluidas cuatro resoluciones y modo oscuro |

## Autenticación y aislamiento

Desde la raíz sin sesión se mostró el formulario. Contraseña errónea devolvió 401, credenciales ficticias correctas 200. Se verificó Inicio con acción de cierre visible. Pedidos, detalle demo-order-ship-overdue, Productos y Laboratorio devolvieron 200, ruta esperada y contenido principal. Tras cerrar se mostró /login y la consulta de sesión devolvió 401. Se usó un usuario efímero distinto al de la base secundaria.

La suite cubrió protección de cinco páginas antes del streaming, rutas BFF y API directa, cookies ausentes o inválidas, rotación, reutilización tras cierre, vencimiento absoluto e inactividad, rol y negocio. Verificó rechazo CSRF en login, logout y reset, límite por cuenta con 429, llave interna y origen, políticas F03 y denegación con Redis indisponible simulado. No se desactivaron las guardas.

## BullMQ con autenticación F04

| Serie | Índices comprobados | Ciclos | Trabajos | Salida |
|---|---|---:|---:|---:|
| cold1 a cold4 | 0–24 en cada lote | 100 | 400 | 0 en los cuatro |
| warm | 0–99 | 100 | 400 | 0 |
| parallel | 0–99 en grupos de diez | 100 | 400 | 0 |
| Total | Sin faltantes ni repeticiones por serie | 300 | 1200 | Correcta |

scripts/f02-cycles.mjs obtuvo una cookie mediante /auth/login por serie y utilizó la llave interna para simulación. Cada PASS exige cuatro comprobaciones. Hubo 300 trabajos normales completados en un intento, 300 completados al segundo, 300 fallos previstos al tercero y 300 ventas completadas con resultado standard y personalización falsa. Los fallos previstos forman parte de las aserciones correctas. Se cotejó cada línea PASS con su serie e índice.
