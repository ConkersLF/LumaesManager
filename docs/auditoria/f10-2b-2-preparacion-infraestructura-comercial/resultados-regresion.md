# F10.2B.2 · Regresión final

Tras el último cambio de scripts/b2-trial.cjs se ejecutó compile y una suite completa. Compilación, typecheck y lint correctos. Vitest aprobó 758/758 en 41 archivos en 142,64 segundos. scenarios registró 79 PASS y bff terminó en OK. La sonda adicional no se sumó al total de Vitest.

En HTTPS privado con fsync y synchronous_commit activos, 100 respuestas de orden midieron mediana 1,92 ms, P95 3,18 ms, P99 5,99 ms y máximo 6,22 ms. Medición del cliente desde solicitud hasta fin de respuesta, con persistencia PostgreSQL anterior al 200. Se usó la muestra ordenada por rango superior. Ninguna superó 500 ms. Sin Internet, presión sostenida ni proxy remoto. No acredita comportamiento en producción.

La preparación corrigió la selección del rol sintético de migración y el SAN de la prueba. No se debilitó la validación TLS. El ensayo es independiente de la aplicación y no mide ni sustituye el receptor comercial definitivo.
