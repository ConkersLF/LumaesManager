# Roadmap y puertas de fase

## `F10.2B.3B.4` · Identidad comercial validada en cuarentena (`663071879`, `held=1`) · 2026-12-22

- Promovida `lumaescommercial:3c-close-03` con [`compose.commercial.attested-3b4.review.yaml`](../infrastructure/docker/compose.commercial.attested-3b4.review.yaml) bajo autorización expresa: `POST /oauth/token` HTTP `200` (`417 ms`) + `GET /users/me` HTTP `200` (`141 ms`) → custodia cifrada restringida **`held`** (`identity_id=663071879`, **`capabilities=[]`**), verificada con `scope-review.cjs --held` y cerrada con `CloseAuthWindow` **`CLOSED_AND_RECONCILED`** (`rc=0`) → `EgressDown` → `VerifyClosed`. El adaptador operativo (`F10.2B.4`) y `F13.3` permanecen bloqueados a la espera de definición explícita de capacidades permitidas sobre los `13` scopes reales.

## `F10.2B.3B.4` diagnosticada y allowlist exacta `attested-3b4` preparada · 2026-12-22

- Completado el tercer intento controlado (`F10.2B.3B.4`) con cierre fail-closed limpio (`CLOSED_AND_RECONCILED`, `0` `/users/me`, `0` tokens) y descifrado literal de los `13` scopes reales de Mercado Libre ([`resumen.md`](auditoria/f10-2b-3b-4-tercer-intento-oauth/resumen.md)). Preparada y validada sin promoción comercial la política de lista cerrada **`attested-3b4`** (`lumaescommercial:3c-close-03`, `sha256:d1c3536d...`, `capabilities=[]`). Sigue vigente **`NO-GO COMERCIAL`** hasta confirmar revocación externa en Mercado Libre y autorizar la promoción y el 4to intento controlado.

## Etapa 2 completada (`F10.2B.3B.3C` operativa lista en `PREPARACION`) · 2026-12-22

- Completados sobre commit `955a58b` y cierre documental posterior: `InstallClientSecret` privado (`CLIENT_SECRET_OK`), `AddEgress` / `VerifyEgress` (`UPGRADE_V3_OK`, `EGRESS_FILES_OK`), `EgressUp` con `@($close3c, $review3c)` y paridad mTLS `GET /__policy_status` (`candidate-3c`, `scopes-3c-v1`), respaldo cifrado verificado `20261222-egress.box` (`schema=c16ZyAKV4zWe`) con copia externa separada confirmada (`H-07` cerrado) y pausa segura `EgressDown` → `VerifyClosed` (`7` contenedores, `0` puertos, `CLOSED_AND_RECONCILED`, `11` volúmenes). Permanece vigente **`NO-GO COMERCIAL`** y **`F10.2B.3B.4`** sin iniciar hasta autorización expresa del propietario.

## Corrección de Seller ID y Etapa 1 completada (`F10.2B.3B.3C`) · 2026-12-22

- Resuelto `HALLAZGO-OP-01` (`profiles: [egress]`), corregido `installation.seller` y los `5` archivos `config` a `'663071879'` mediante el nuevo procedimiento soportado `UpdateSeller`, promovida la infraestructura base + túnel comercial a **`lumaescommercial:3c-close-02`** (`sha256:4d02c69b...`, **`Up` → `VerifyClosed` → `TunnelUp` → `VerifyClosed` todos `rc=0`**) y alineado `CT-03`. Verificados `13/13` POSIX, `19/19` Vitest `3c` + `17/17` portables, `typecheck=0`, `lint=0`, `run-close-3c.ps1 -Fault None` (`rc=0`) y laboratorio sintético `UpdateSeller`. Decisiones: **Etapa 1 `COMPLETADA` (`PREPARACION`)** · **Etapa 2 `PENDIENTE DE AUTORIZACIÓN`** · **`NO-GO COMERCIAL`** (`F10.2B.3B.4`, `F10.2B.4` y `F13.3` bloqueadas).

## Reanudación de recuperación comercial `F10.2B.3B.3C` (parcial detenido) · 2026-12-21

- Ejecutada Etapa 1 parcial bajo autorización del propietario ([`preparacion-operativa-definitiva/`](auditoria/f10-2b-3b-3c-desbloqueo-oauth/preparacion-operativa-definitiva/resumen.md)): commit local `110c427`, `postgres-1` recuperado sano (`PREPARACION`, `gen=1`, `0` flows/tokens, `drain-status rc=0`), nuevo respaldo verificado `lumaescommercial-prep-20261221-recup.box` y servicios `redis`/`receiver`/`api`/`web`/`proxy` saludables en `:3c-close-01` (`VerifyClosed rc=0`), detenido antes de `TunnelUp` y Etapa 2 por `HALLAZGO-OP-01` (`egress` sin `profiles: [egress]` en `compose.commercial.close-3c.yaml` causando `Up rc=1` y stub `egress-1 Exited 0`). Decisiones: **Recuperación `PARCIAL`** · **Preparación 3er intento `BLOQUEADA`** · **`NO-GO COMERCIAL`** (`F10.2B.3B.4`, `F10.2B.4` y `F13.3` sin iniciar).

## Auditoría independiente del cierre transaccional `F10.2B.3B.3C` · 2026-12-21

- Concluida revisión independiente del cierre transaccional sin modificar código comercial ([`auditoria-independiente/`](auditoria/f10-2b-3b-3c-desbloqueo-oauth/correccion-cierre-transaccional/auditoria-independiente/resumen.md)): **Auditoría técnica `APROBADA CON OBSERVACIONES`** · **Continuidad operativa `LISTA PARA RECUPERACIÓN OPERATIVA CON AUTORIZACIÓN`** · **`NO-GO COMERCIAL`**. Acreditados `lumaescommercial:3c-close-01` (`sha256:05f0b7...`), `7/7` recorridos `run-close-3c.ps1`, `10/10` sondas PostgreSQL 18, `4/4` sondas PowerShell 5.1 y `18/18` Vitest focalizadas (`oauth-close-audit-3c.test.ts` + suites previas; `typecheck=0`, `lint=0`). Quedan documentados `HALLAZGO-CT-01`..`04` sin impedimentos técnicos para recuperación controlada de `lumaescommercial` en `PREPARACION` bajo autorización expresa del propietario y confirmación `H-07`; permanecen bloqueadas `F10.2B.3B.4`, `F10.2B.4` y `F13.3`.

## F10.2B.3B.3C · Cierre transaccional · 2026-12-21

[Corrección focalizada](auditoria/f10-2b-3b-3c-desbloqueo-oauth/correccion-cierre-transaccional/resumen.md). Se bloquean transiciones Docker ante conciliación pendiente por ventana y flujo. 837 pruebas Vitest y siete recorridos adicionales. Aprobada con observaciones en laboratorio. Operación bloqueada, H-07 y revisión independiente pendientes. NO-GO comercial. Instalación detenida, sin vinculación acreditada.

### Verificación operativa previa controlada F10.2B.3B.3C · 2026-12-21

- Ejecutada auditoría operativa no destructiva ([`preparacion-operativa/`](auditoria/f10-2b-3b-3c-desbloqueo-oauth/preparacion-operativa/resumen.md)): **Recuperación `BLOQUEADA`** · **Preparación 3er intento `BLOQUEADA`** · **`NO-GO COMERCIAL`** (`F10.2B.3B.4` no iniciada). `lumaescommercial` permanece detenido e intacto (`Exited (255)` × `7`, `10` volúmenes). Requiere confirmar `H-07`, autorización expresa del propietario (`Sección 4`) para recuperar `postgres`/servicios y corrección dirigida en `CloseAuthWindow`/`EgressDown` (`Sección 9`) antes de cualquier ventana OAuth real.

### Remediación final previa a preparación operativa · 2026-12-21

- Completada remediación técnica de `HALLAZGO-01`–`08` y guía operativa de `HALLAZGO-09` dentro de `F10.2B.3B.3C` ([`remediacion-final/`](auditoria/f10-2b-3b-3c-desbloqueo-oauth/remediacion-final/resumen.md)): **Remediación técnica `APROBADA`** · **Preparación operativa `LISTA CON CONDICIONES`** · **`NO-GO COMERCIAL`**. Nueva imagen `lumaescommercial:3c-identity-remediacion-02`, overlays desacoplados (`identity-3c.yaml` e `identity-3c.review.yaml`), paridad anti-degradación/mTLS, rechazo JSON estricto, lector CLI `--held` y regresión integral (`46/46` / `837/837` Vitest, `79/79` WireMock, `13/13` POSIX, `Rehydrate` mTLS). Permanecen bloqueadas `F10.2B.3B.4`, `F10.2B.4` y `F13.3` hasta recuperar controladamente `lumaescommercial`, confirmar `H-07` y acreditar contrato oficial granular.

### Auditoría independiente de candidata OAuth · 2026-12-21

- Ejecutada auditoría independiente ([`auditoria-independiente/`](auditoria/f10-2b-3b-3c-desbloqueo-oauth/auditoria-independiente/resumen.md)): **Auditoría técnica `APROBADA CON OBSERVACIONES`**, **Preparación 3er intento `LISTA CON CONDICIONES`**, **`NO-GO COMERCIAL`** (`F10.2B.3B.3C` sigue sin promoción comercial y `F10.2B.3B.4`/`F10.2B.4`/`F13.3` permanecen bloqueadas). Acreditado mTLS multi-proceso y `Rehydrate` completo en laboratorio aislado; registrados `HALLAZGO-01` (`migrate` en `:2a`), `HALLAZGO-02` (asimetría de indicador `api`/`egress`) y condiciones de recuperación de `lumaescommercial`.

## F10.2B.3B.3C · Candidata de identidad restringida · 2026-12-21

[Informe y evidencias](auditoria/f10-2b-3b-3c-desbloqueo-oauth/resumen.md). GO condicionado solo en laboratorio. Se validaron 831 pruebas y el recorrido 1+1 con Backup y Verify cerrados. La excepción está desactivada por defecto. Solo una revisión independiente y autorización expresa permitirían sustituir la exigencia de conocer cada scope antes de identificar al vendedor. Se conserva el NO-GO comercial. Se observaron siete contenedores comerciales detenidos, sin intervención.

## Estado vigente · Post-recuperación (2026-12-20)

Tras la consolidación hasta `b5e29a8` y la recuperación posterior al formateo de Windows:
- **Completadas en simulación privada (`ML_MODE=disabled`, `lumaes_test`):** `F0`–`F10` (`F10.1`), `F10.2A` (`10.2A.1`–`10.2A.2`), `F11.1`–`F11.5.1`, `F12.1`–`F12.6.1` (`F12.6A`), `F13.1`, `F13.2` y `F13.7.1A` (monitor informativo de consumo API en `lumaes_test`). `lumaui102`, `lumaaudit155` y `lumaes-manager-test-f03` están recuperados en Docker; `lumaf12local`, `lumareg102` y `lumaes-manager` requieren reconstrucción en Docker.
- **Pista comercial aislada (`lumaescommercial`):** implementadas en código y validadas previamente `F10.2B.2`–`F10.2B.3A.1` (`checkpoint-f10-2b-prepublicacion-comercial` en `d663daf`), `F10.2B.3B.2A` y `F10.2B.3B.3A` (`scope-policy.cjs`). El entorno comercial `lumaescommercial` funciona en `PREPARACION` con siete contenedores, sin puertos publicados en Windows, sin autorización vinculada y con el Client Secret diferido. En `49421b6` se agregó preparación sintética inicial ([`preparacion-3c.md`](auditoria/f10-2b-3b-3b-contrato-oauth-granular/preparacion-3c.md)) y en la [auditoría independiente 3C](auditoria/f10-2b-3b-3b-contrato-oauth-granular/auditoria-independiente-3c/resumen.md) se emitió **Decisión técnica `APROBADA CON OBSERVACIONES`** y **`NO-GO COMERCIAL`** (`F10.2B.3B.3C` sigue sin implementación ni desbloqueo funcional).
- El propietario confirmó la revocación anterior. Mantener `F10.2B.3B.3B` en **NO-GO** y bloqueadas `F10.2B.3B.3C`, `F10.2B.3B.4`, `F10.2B.4` y `F13.3` hasta confirmar los permisos granulares con evidencia oficial y obtener autorización expresa. En Mercado Libre Developers, Productos → Autenticación y autorización → Lumaes Manager, el formulario impidió avanzar porque exige certificación del Developer Partner Program. No se envió la consulta ni se creó un ticket.

### Remediación de auditoría independiente 3C · 2026-12-20

- Ejecutada dentro de `F10.2B.3B.3C` sin abrir nueva fase ni alterar la política OAuth: [`remediacion-auditoria-3c/`](auditoria/f10-2b-3b-3b-contrato-oauth-granular/remediacion-auditoria-3c/resumen.md) (`Decisión técnica: APROBADA CON OBSERVACIONES` · `NO-GO COMERCIAL`). Endurecidos inventario diagnóstico (`scopes-3c-v1` + compatibilidad `scopes-3a-v1`), `scope-review.cjs` y recifrado atómico en `admin.cjs rekey`, validados en `lumaaudit155` (`45/45` / `827/827`), `lumaremed3c` e imagen aislada `lumaescommercial:f10-2b-3b-3c-remediacion`; `lumaescommercial` permanece sin despliegue nuevo ni tercer consentimiento.

## F10.2A · 2026-12-13

[Preparación frontend](auditoria/f10-2a-preparacion-frontend/resumen.md) concluida en testing privado con cuatro consultas de lectura, 395 pruebas y 79 escenarios aprobados. [Arranque para Antigravity](auditoria/f10-2a-preparacion-frontend/guia-entorno-antigravity.md). Backend en pausa. El diseño v07 queda pendiente de autorización. Sin conexión comercial ni cambios visuales.

## Actualización vigente · Fase 3

F3 implementada. F4 propuesta: acordar indicadores y primer recorrido móvil; construir lista/detalle y vista de laboratorio con datos ficticios; validar accesibilidad y filtros; probar selección, repetición y reinicio de escenarios. Cierre con recorrido reproducible y sin acceso al laboratorio en producción. [Dependencias y criterios](SIMULATION_SCENARIOS.md).

Cada fila requiere evidencia de aceptación y registro de cierre en estado, handoff y changelog. El propietario autoriza el inicio de la fase siguiente. Seguridad y pruebas acompañan todos los entregables.

| Fase y objetivo | Entregable | Dependencia | Aceptación y condición de cierre | Riesgo |
|---|---|---|---|---|
| 0 Preparar entorno | Inventario y raíz local | Herramientas del propietario | Verificar instalaciones y aislar servicios ajenos | PATH distinto |
| 1 Definir arquitectura | Documentos, diagramas, ADR y continuidad | F0 | Revisar inventario, enlaces, alcance, pendientes y registrar validaciones documentales | Confundir propuesta con implementación |
| 2 Infraestructura y BD | Workspace mínimo, Compose privado, esquema inicial, migración y restauración | F1 y autorización; decisión de runtime | Entorno reproducible, recursos propios, integridad y recuperación verificadas | Incompatibilidad o colisión |
| 3 Simulador | WireMock, puertos y fixtures deterministas | F2 | Repetir casos del laboratorio sin egreso ni credenciales reales | Divergencia del canal |
| 4 Interfaz y dashboard | Navegación, pendientes y filtros con datos ficticios | F3 | Operador encuentra venta urgente en móvil o escritorio | Exceso de alcance visual |
| 5 Ventas y conversaciones | Venta, líneas, pack, respuestas y revisiones | F3–4 | Compra mixta y conversación compartida sin asociaciones erróneas | Identidad de líneas |
| 6 Automatización | Reglas, intenciones, pausa, conciliación y cola básica de trabajo | F5 | Venta pagada → contacto elegible simulado → respuesta → lista para producción; verificar rechazo y resultado incierto | Duplicados o contacto indebido |
| 7 Producción e inventario | Etapas del taller, reservas, libro y reposición | F5–6 | Dos reservas no consumen las mismas unidades; cancelación y previsión trazables | Conteo erróneo |
| 8 Notificaciones y PWA | Alertas, instalación y política de caché | F4–6 | Consentimiento y alertas deduplicadas; offline sin exposición de datos | Caché persistente |
| 9 Integración real | OAuth y adaptador validado con permisos de prueba | F3, F5–6, aplicación autorizada | Verificar permisos, motivos, ventanas, errores y conciliación con evidencia; revisión comercial | Autorización insuficiente |
| 10 Seguridad y pruebas integrales | Informe de acceso, recuperación, carga y regresión | Componentes a liberar y F9 para recorrido real | Corregir hallazgos críticos y ensayar restauración/reversión | Fallas de operación |
| 11 Producción | Linux, HTTPS, backup y monitoreo | F10, infraestructura y autorización explícita | Salud, restauración y seguimiento verificados, activación de efectos controlada por propietario | Despachos duplicados al activar |
| 12 Móvil nativo | Cliente React Native/Expo previa validación | API estable, demanda operativa y F11 | Flujo esencial en dispositivo y paridad de permisos | Duplicar lógica comercial |

MVP de producto: F2–6 demuestran el circuito de instrucciones en simulación. F7–8 amplían operación sin ser dependencias funcionales del adaptador de F9. Si se quiere adelantar el piloto real, solicitar reordenación expresa y mantener las puertas de seguridad y despliegue.

## Alcance de fase 2 autorizado y ejecutado
1. Cerrar runtime, gestor y matriz ORM/driver/PostgreSQL; revisar ADR y respaldo selectivo. Elegir Node 24 aislado o combinación con soporte expreso de 26. Entregar registro de versiones y decisión.
2. Inventariar contenedores, redes, volúmenes y puertos antes de iniciar. Ante colisión, detener la preparación del recurso conflictivo y proponer puerto nuevo. Definir Compose lumaes-manager, red privada, loopback opcional y volúmenes propios.
3. Crear workspace mínimo de configuración/persistencia, lockfile y variables validadas con ejemplos ficticios. Levantar solo PostgreSQL y Redis del proyecto después de revisar configuración efectiva. Health checks, usuario de aplicación de mínimo privilegio y rol de migración separado.
4. Modelar subconjunto MVP de cuenta, identidad, venta, líneas, referencias, eventos, outbox e intención. Aplicar migración a BD nueva y aislada; verificar FK entre cuentas, unicidad ante concurrencia, importes exactos y fechas. Registrar ampliaciones diferidas.
5. Probar instalación reproducible, reinicio y persistencia, reconstrucción desde migración limpia y restauración de copia sintética a destino temporal distinto. Comparar inventario ajeno antes/después. Registrar evidencias y actualizar transferencia.

Entregables de salida: configuración reproducible, matriz validada, migración inicial y evidencia saneada de aislamiento, integridad y restauración. Fuera de esta propuesta: ventas reales, endpoints comerciales, pantallas comerciales, laboratorio completo y automatización de mensajes.
