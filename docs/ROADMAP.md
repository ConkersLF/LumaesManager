# Roadmap y puertas de fase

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
