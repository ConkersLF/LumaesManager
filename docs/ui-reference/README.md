# Flujo de Iteración UI/UX por Versiones (`docs/ui-reference`)

Este directorio coordina el ciclo iterativo de diseño e implementación frontend de **Lumaes Manager** (`apps/web/`).

## Estructura por versión

Cada iteración utiliza una carpeta numerada cronológicamente (`v01-...`, `v02-...`, ...):

```text
docs/ui-reference/
├── README.md
├── intercambio/                        # Paquetes ZIP autocontenidos para compartir con ChatGPT
│   └── v01-pedidos-bandeja-entrega.zip
└── v01-pedidos-bandeja/
    ├── entrada/                        # Referencia visual (PNG/HTML/spec.md) definida por ChatGPT
    └── entrega-frontend/               # Resultado implementado en apps/web + resumen.md + capturas/
```

## Reglas de colaboración

1. **Roles separados:**
   - **Diseño / Revisión (ChatGPT):** crea la siguiente carpeta `vXX-<modulo>-<tema>/entrada/` con su referencia visual (PNG/HTML) y especificaciones (`spec.md` o prompt), tomando como base la última entrega. No edita `apps/web/` ni carpetas `entrega-frontend/` anteriores.
   - **Implementación Frontend (Antigravity):** lee `vXX-.../entrada/`, implementa únicamente en `apps/web/` (respetando backend, contratos, PostgreSQL, Redis, Docker y WireMock) y publica el resultado bajo el procedimiento obligatorio de entrega indicado abajo.
   - **Backend y contratos (Codex):** se documenta por separado en `docs/handoff/` (`FRONTEND.md`, `GUIAS_FRONTEND.md`, `ALTA_REGLAS.md`, etc.).
2. **Rutas relativas en reportes:** dentro de `entrega-frontend/resumen.md`, las imágenes deben referenciarse de forma relativa (`./capturas/...`) para portabilidad entre entorno local, ZIP, ChatGPT y Git.
3. **Versionado en Git:** por el momento todo el contenido de `docs/ui-reference/` se conserva sin excluir en `.gitignore` para revisión y subida a Git por el propietario.
4. **Inmutabilidad entre iteraciones:** nunca se sobrescriben carpetas ni ZIPs de entregas de iteraciones anteriores.

## Procedimiento obligatorio de entrega al finalizar cada iteración

Al concluir cada iteración UI/UX se debe ejecutar obligatoriamente este checklist:

1. **Generar o actualizar `resumen.md`** dentro de `docs/ui-reference/<iteracion>/entrega-frontend/` incluyendo obligatoriamente:
   - Cambios implementados.
   - Archivos modificados.
   - Validaciones ejecutadas y resultados.
   - Diferencias respecto a la referencia visual.
   - Problemas detectados.
   - Limitaciones.
   - Recomendaciones para futuras iteraciones.
   - Pendientes de backend (cuando corresponda).
2. **Guardar capturas reales de la implementación** dentro de `entrega-frontend/capturas/` cubriendo al menos:
   - `1920x1080` (escritorio).
   - `1366x768` (portátil).
   - `820x1024` (tableta).
   - `390x844` (móvil).
   - Modo oscuro.
3. **Generar automáticamente el paquete ZIP de intercambio** dentro de `docs/ui-reference/intercambio/` con el nombre `<iteracion>-entrega.zip`, conteniendo exactamente:
   - `README.md` (de `docs/ui-reference/`).
   - `<iteracion>/entrada/` (de la iteración actual).
   - `<iteracion>/entrega-frontend/` (de la iteración actual, con `resumen.md` y `capturas/`).
4. **Higiene y confidencialidad estricta:** nunca incluir credenciales, tokens, archivos `.env`, bases de datos, información privada de compradores ni código fuente ajeno a las referencias UI/UX.
5. **Entrega al propietario:** informar la ruta absoluta del ZIP generado para compartirlo directamente con ChatGPT.

## Índice de versiones

| Versión | Módulo | Entrada | Entrega Frontend | Paquete ZIP | Estado |
| --- | --- | --- | --- | --- | --- |
| `v01-pedidos-bandeja` | Pedidos pendientes y detalle | [entrada](./v01-pedidos-bandeja/entrada/) | [resumen.md](./v01-pedidos-bandeja/entrega-frontend/resumen.md) | `intercambio/v01-pedidos-bandeja-entrega.zip` | Implementada y verificada |
| `v02-pedidos-refinamiento` | Pedidos pendientes (responsive y chips) | [entrada](./v02-pedidos-refinamiento/entrada/) | [resumen.md](./v02-pedidos-refinamiento/entrega-frontend/resumen.md) | `intercambio/v02-pedidos-refinamiento-entrega.zip` | Implementada y verificada |
| `v03-inicio-dashboard` | Estado del sistema (`/`) | [entrada](./v03-inicio-dashboard/entrada/) | [resumen.md](./v03-inicio-dashboard/entrega-frontend/resumen.md) | `intercambio/v03-inicio-dashboard-entrega.zip` | Implementada y verificada |
| `v04-productos-reglas` | Productos y personalización (`/productos`) | [entrada](./v04-productos-reglas/entrada/) | [resumen.md](./v04-productos-reglas/entrega-frontend/resumen.md) | `intercambio/v04-productos-reglas-entrega.zip` | Implementada y verificada |
| `v05-laboratorio-simulacion` | Laboratorio de simulación (`/laboratorio`) | [entrada](./v05-laboratorio-simulacion/entrada/) | [resumen.md](./v05-laboratorio-simulacion/entrega-frontend/resumen.md) | `intercambio/v05-laboratorio-simulacion-entrega.zip` | Implementada y verificada |
| `v06-integracion-mercadolibre` | Integración Mercado Libre (`/integracion/mercadolibre`) | [entrada](./v06-integracion-mercadolibre/entrada/) | [resumen.md](./v06-integracion-mercadolibre/entrega-frontend/resumen.md) | `intercambio/v06-integracion-mercadolibre-entrega.zip` | Implementada y verificada |
| `v07-pedidos-comerciales` | Pedidos comerciales de contrato (`/pedidos`) | [entrada](./v07-pedidos-comerciales/entrada/) | [resumen.md](./v07-pedidos-comerciales/entrega-frontend/resumen.md) | `intercambio/v07-pedidos-comerciales-entrega.zip` | Implementada y verificada |
| `v08-detalle-pedido-comercial` | Detalle de pedido comercial (`/pedidos/contrato/[external]`) | [entrada](./v08-detalle-pedido-comercial/entrada/) | [resumen.md](./v08-detalle-pedido-comercial/entrega-frontend/resumen.md) | `intercambio/v08-detalle-pedido-comercial-entrega.zip` | Implementada y verificada |
| `v09-monitoreo-operativo` | Integración Mercado Libre: monitoreo operativo (`/integracion/mercadolibre`) | [entrada](./v09-monitoreo-operativo/entrada/) | [resumen.md](./v09-monitoreo-operativo/entrega-frontend/resumen.md) | `intercambio/v09-monitoreo-operativo-entrega.zip` | Implementada y verificada |
| `v10-inicio-dashboard-comercial` | Estado del sistema: dashboard comercial (`/`) | [entrada](./v10-inicio-dashboard-comercial/entrada/) | [resumen.md](./v10-inicio-dashboard-comercial/entrega-frontend/resumen.md) | `intercambio/v10-inicio-dashboard-comercial-entrega.zip` | Implementada y verificada |
| `v11-productos-reglas-comerciales` | Productos y personalización: catálogo comercial (`/productos`) | [entrada](./v11-productos-reglas-comerciales/entrada/) | [resumen.md](./v11-productos-reglas-comerciales/entrega-frontend/resumen.md) | `intercambio/v11-productos-reglas-comerciales-entrega.zip` | Implementada y verificada |
| `v12-plantillas-mensajes` | Productos y personalización: plantillas de mensajes (`/productos?fuente=contrato&vista=plantillas`) | [entrada](./v12-plantillas-mensajes/entrada/) | [resumen.md](./v12-plantillas-mensajes/entrega-frontend/resumen.md) | `intercambio/v12-plantillas-mensajes-entrega.zip` | Implementada y verificada |
| `v13-detalle-solicitudes-personalizacion` | Detalle de pedido comercial: personalización e historial (`/pedidos/contrato/[external]?vista=personalizacion`) | [entrada](./v13-detalle-solicitudes-personalizacion/entrada/) | [resumen.md](./v13-detalle-solicitudes-personalizacion/entrega-frontend/resumen.md) | `intercambio/v13-detalle-solicitudes-personalizacion-entrega.zip` | Implementada y verificada |
| `v14-monitoreo-automatizaciones` | Integración Mercado Libre: monitoreo de automatizaciones (`/integracion/mercadolibre?vista=automatizaciones`) | [entrada](./v14-monitoreo-automatizaciones/entrada/) | [resumen.md](./v14-monitoreo-automatizaciones/entrega-frontend/resumen.md) | `intercambio/v14-monitoreo-automatizaciones-entrega.zip` | Implementada y verificada |
| `v15-bandeja-personalizaciones` | Bandeja de personalizaciones (`/personalizaciones`) y navegación móvil | [entrada](./v15-bandeja-personalizaciones/entrada/) | [resumen.md](./v15-bandeja-personalizaciones/entrega-frontend/resumen.md) | `intercambio/v15-bandeja-personalizaciones-entrega.zip` | Implementada y verificada |
| `v16-editor-instrucciones` | Editor de instrucciones de grabado (`/personalizaciones/[sale]?vista=instrucciones`) | [entrada](./v16-editor-instrucciones/entrada/) | [resumen.md](./v16-editor-instrucciones/entrega-frontend/resumen.md) | `intercambio/v16-editor-instrucciones-entrega.zip` | Implementada y verificada |
| `v17-aprobacion-preparacion` | Aprobación administrativa y preparación (`/personalizaciones/[sale]?vista=aprobacion`) + regresión ordinal v16 | [entrada](./v17-aprobacion-preparacion/entrada/) | [resumen.md](./v17-aprobacion-preparacion/entrega-frontend/resumen.md) | `intercambio/v17-aprobacion-preparacion-entrega.zip` | Implementada y verificada |
| `v18-seguimiento-produccion` | Seguimiento de producción, calidad e incidencias (`/personalizaciones/[sale]?vista=produccion`) + corrección `409` v17 | [entrada](./v18-seguimiento-produccion/entrada/) | [resumen.md](./v18-seguimiento-produccion/entrega-frontend/resumen.md) | `intercambio/v18-seguimiento-produccion-entrega.zip` | Implementada y verificada |
