# Evidencia saneada · 12 de diciembre de 2026

| Control | Resultado |
|---|---|
| Dependencias | Build de deps sin caché, pnpm install --frozen-lockfile --strict-peer-dependencies, 422 paquetes |
| Build de aplicación, generación Prisma, typecheck y lint | Correctos. Se corrigió una lectura TypeScript de JSON desconocido antes del build final |
| PostgreSQL | Siete desde cero y actualización independiente 6 → 7 con un pedido conservado |
| Vitest | 17/17 archivos, 190/190 pruebas en 30,74 s. 156 anteriores más 34 casos F06 parametrizados |
| WireMock histórico | 79/79 identificadores PASS comparados con el catálogo |
| Chromium | Navegador ajeno rechazado, Strict ausente en GET y presente en POST, 303 nativo correcto y logout impide completar |
| Concurrencia | 100 ciclos con dos clientes Prisma independientes, 200 contendientes y 100 reentregas obsoletas. Diferencia exacta de /stats del proveedor de 100 solicitudes. Una versión nueva por ciclo |
| Reinicios | Dos procesos renew activos. Reinicio de API y ambos renovadores sin renovación anticipada. Al vencer reviewAt hubo una sola solicitud y un incremento de versión |
| Recuperación | Al volver a arrancar ambos renovadores con una reserva abandonada se obtuvo REFRESH_UNCERTAIN, sin incremento en /stats |

## Verificaciones por grupo

- Custodia. Flujo F05 hasta PostgreSQL, dos sobres, vencimiento de 3600 s y margen de 120 s. Alteraciones de cuerpo, tag, generación y propósito, clave equivocada o ausente bloquearon HTTP. SQL rechazó vendedor, ambiente y naturaleza incompatibles. La prueba de sustitución empleó contexto alterado y restricciones, sin crear un segundo vendedor comercial. Recifrado interrumpido por clave ausente y reanudado con dos claves, repetición idempotente y renovación posterior.
- Renovación. Se comprobó reutilización explícita rechazada directamente en el proveedor. Casos independientes de grant expirado, revocación ficticia, vendedor distinto, permisos modificados, cliente incorrecto, 400/401/403/429/500, contenido incompleto o malformado, timeout previo, pérdida tras consumo y respuesta tardía. Cada caso negativo produjo una solicitud y ninguna adicional en el siguiente barrido o reentrega.
- Fallos. Dos procesos hijos terminaron deliberadamente con código 77 en barreras de reserva y recepción de respuesta. El proveedor observó respectivamente cero y una solicitud. Se envejeció la reserva solo en testing para activar recuperación. Un fallo inyectado en la transacción de persistencia produjo error saneado sin repetición. No se desconectó físicamente PostgreSQL. Se probaron respuesta obsoleta tras recuperación, nueva autorización y baja. No existe bloqueo Redis que pueda expirar y otorgar permiso.
- Seguridad. Sin sesión, otro negocio y CSRF fueron rechazados. Se revisaron respuestas administrativas, registros de servicios y Vitest, 192 claves Redis decodificadas incluidos valores de BullMQ y filas de ambas tablas sin coincidencias del patrón de tokens sintéticos. No se generaron capturas ni volcados de cuerpos. Los eventos acumulados incluyeron 37 altas de custodia, 102 renovaciones correctas, 12 inciertas y dos recifrados. Estos totales combinan varios ensayos y no son el contador de la serie de 100.
- Aislamiento. Proyectos nuevos lumaf06v y lumaf06u, redes privadas internas, destinos de testing, imágenes propias, volúmenes independientes y sin enlaces de puertos. Se comprobaron la configuración y los montajes en el principal. El navegador se ejecutó en la red de prueba. Servicios detenidos al cierre. Las comprobaciones de contenido son acotadas y no garantizan ausencia en sistemas externos de trazas ni equivalen a captura de tráfico.
