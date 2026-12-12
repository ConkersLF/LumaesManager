# F01 · Estado de Lumaes Manager

11 de diciembre de 2026 · D:\Desarrollo\LumaesManager · main, HEAD ebbbc3e

**Decisión recomendada: mantener la simulación local. No abrir aún monitoreo, automatizaciones ni acceso público.** La aprobación de la aplicación, reportada en revisión por el propietario, resolvería una dependencia externa. Seguirían pendientes la identidad del operador, OAuth, el adaptador real, la recepción durable y el aislamiento de operaciones.

| Dirección prevista | Resultado de inspección |
|---|---|
| https://api.lumaes.store/auth/mercadolibre/callback | Sin controlador GET ni flujo de autorización |
| https://api.lumaes.store/webhooks/mercadolibre | Sin controlador POST. POST /lab/events exige un contrato ficticio incompatible |

La comparación corresponde al enrutamiento de apps/api/src/main.ts y lab.ts. No se consultaron dominios, DevCenter ni servicios. Se desconoce cualquier reescritura externa. No dirigir avisos reales al laboratorio.

## Recorrido comprobado en código

1. Next consume datos de demostración y rutas de laboratorio. LabController.run invoca lab.mjs con un escenario del catálogo. WireMock suministra recursos controlados.
2. SimulationInbox guarda IncomingEvent para una cuenta ficticia y agrega trabajo a Redis. El worker despacha sale hacia processSale y usa probe para diagnóstico.
3. Se consultan venta, reglas, elegibilidad e historial. Una reserva en PostgreSQL bloquea el segundo intento para la misma cuenta, corrida y venta. El único transporte de mensajes encontrado apunta a WireMock.
4. Al terminar la CLI, la API guarda una proyección JSON si hay detalle. No hay sincronizador de pedidos reales. La bandeja combina esas proyecciones con DEMO_ORDERS.

## Alcance y confianza

Se inspeccionó el árbol de trabajo, incluidos cambios locales y archivos sin seguimiento. El commit solo identifica la base. Entre los archivos fuera de HEAD figuran controladores de laboratorio, contratos, automatización y cuatro migraciones posteriores a foundation. Antes de construir otra instalación, verificar que la entrega revisada incluye dichos archivos.

Se contrastaron README, docs/FASE_2.md, PROJECT_STATUS, HANDOFF, ROADMAP, decisiones, seguridad, despliegue, modelo, pruebas y documentación de simulación con el código. docs/handoff/ recoge el alta de reglas y guías. Los resúmenes de docs/ui-reference/ cubren bandeja y refinamiento v01–02, inicio v03, productos v04 y laboratorio v05. Son antecedentes de interfaz. La documentación de fase 4 delimita el cierre al entorno local.

- Vitest contiene 39 casos web en ocho archivos, cinco de base y cinco de diagnóstico contando las tres filas parametrizadas. El resumen v05 registra 48/49 y luego 49/49. Su desglose omite lab-workbench.test.ts, cuyos tres casos completan el total.
- docs/TESTING.md menciona 74 escenarios. catalog.json contiene 79 y PROJECT_STATUS registra 79 en fase 4. El catálogo incluye ensayos HTTP directos y casos que sí ejecutan el worker.
- Auditoría estática. No hay una nueva ejecución certificada. foundation.test.ts crea y elimina registros, diagnostics.test.ts encola trabajos y lab.mjs configura WireMock. Se excluyeron estas operaciones, instalaciones, migraciones, cambios de servicios y tráfico real. No se comprobaron versiones en ejecución, datos aplicados, permisos efectivos, copias ni infraestructura pública.

**Siguiente decisión:** autorizar por separado el trabajo local de preparación P0. El primer piloto propuesto se limita a una cuenta en lectura, sujeto a aprobación y controles. La autorización para enviar mensajes quedaría para una fase posterior.

Consultar [matriz](matriz-funcional.md), [riesgos](riesgos.md) y [plan](plan-implementacion.md).

