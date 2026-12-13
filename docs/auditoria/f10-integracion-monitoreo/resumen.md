# F10 · Integración y monitoreo privados

12 de diciembre de 2026. La base es el checkpoint local 9f33e53db97386dead646a129fdaddcac2ae6320 más F09 sin registrar. Se preservaron F08.1 y F09. La composición integra transporte TLS privado, política de capacidades, retorno OAuth entre hosts, custodia, tareas independientes, webhook privado, consultas administrativas, diagnóstico y respuesta de emergencia.

Pasaron 363 pruebas de Vitest y 79 escenarios simulados. Chromium, dos terminaciones reales, 100 carreras de programación, interrupciones de dependencias y restauración se comprobaron por separado. El ensayo de 60.45 s no acredita operación permanente. Revisar [resultados](resultados-pruebas.md), [arquitectura](arquitectura-integracion.md) y [pendientes](pendientes.md).

Los contratos están disponibles para preparar [UI v07](handoff-ui-v07.md). La integración habitual y el BFF permanecen sin cambios. No se modificaron las diez migraciones, pantallas, datos del entorno habitual ni checkpoints. Sin autorización real, commit, etiqueta, publicación ni inicio de fases posteriores.
