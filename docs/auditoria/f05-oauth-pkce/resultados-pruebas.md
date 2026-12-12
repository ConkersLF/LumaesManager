# Validación local F05 · 12 de diciembre de 2026

Base extraída mediante git archive del SHA 9557e09b597b6fd5483e67db65754cfa0433718f, con el parche aplicado en un árbol auxiliar. Proyecto nuevo lumaf05z. Se verificó ausencia de recursos homónimos y configuración efectiva antes de levantarlo. La inspección de siete contenedores confirmó red exclusiva lumaf05z_private interna, cero enlaces de puertos, volúmenes lumaf05z_testpg y lumaf05z_testredis y montajes de solo lectura desde la copia de prueba. Se usaron etiquetas lumaf05z:test, lumaf05z-deps:test y lumaf05z-browser:test. El motor y capas base son compartidos. No se reutilizaron proyectos F04.1. El proceso de construcción utilizó repositorios de dependencias. Los procesos de prueba permanecieron en la red interna.

| Control | Resultado |
|---|---|
| pnpm install --frozen-lockfile --strict-peer-dependencies | Capa inicial en caché. Repetición independiente sin caché en target deps correcta, 422 paquetes |
| Generación Prisma y build | Prisma 7.10.1 y pnpm build correctos |
| Base nueva | Seis migraciones desde foundation hasta admin_auth y seed sintético correctos |
| pnpm typecheck y pnpm lint | Ambos con salida 0 |
| Vitest en serie por archivo | 16/16 archivos, 156/156 casos en 23,14 segundos |
| F04.1 | 117/117 previos, sin alterar las pruebas históricas |
| OAuth | 39/39 nuevos, incluido el vector del apéndice B de RFC 7636 |
| Simulación comercial | 79/79 PASS comparados por identificador con el catálogo, sin diferencias |
| Chromium | Sesión Strict comprobada, retorno ajeno denegado, GET externo sin cookie y POST con cookie, 303 nativo completado, cierre impide continuar |
| Registro | 25 eventos oauth_fixture observados en la revisión final. Sin coincidencias de secretos de entorno, tokens sintéticos, cookies, verificadores ni consultas code/state en logs de web, API y proveedor |

## Correspondencia con los 34 controles solicitados

- 1–8. Inicio autorizado, falta de sesión, deshabilitación, CSRF, independencia de estados y challenges, S256 y vector oficial. El cruce de códigos entre solicitudes confirma que el verifier no se comparte.
- 9–18. Retorno válido, ausencias, duplicados, estado inventado, expiración acelerada solo de una clave de prueba, repetición y carrera con un solo ganador. Otro navegador, otro operador y otra sesión del operador rechazados. Revocación y deshabilitación comprobadas. Políticas rechazan ambientes incompatibles.
- 19–27. Denegación, código desconocido, vencido o consumido, challenge incorrecto, redirect no coincidente, fallo de cliente y secreto, respuestas incompleta, malformada o no JSON, 400/401/429/500, timeout y pérdida tras consumo. El segundo callback siempre falla.
- 28–34. Destinos constantes y configuración comercial rechazada antes de HTTP. Comprobaciones de respuestas y llamadas del logger, rechazo de redirección HTTP 307 y destinos arbitrarios, regresiones F03/F04, indisponibilidad Redis con doble y recuento de cuentas sin altas. El receptor no contiene operaciones de escritura sobre cuentas.

## Incidencias y límites

En la primera ejecución pasaron 154 de 155. El BFF intentaba leer JSON vacío y devolvía 503 ante un inicio inválido. Se preservó el 400, se añadió un control de registros y se repitió la suite. En otra repetición del navegador la cuota global F04 bloqueó el login. Se comprobó login_limited y se esperó el vencimiento natural sin alterar la protección. El recorrido ampliado pasó después. No se midió tráfico con captura de paquetes. La evidencia de aislamiento proviene de configuración, red interna, lista fija de destinos y pruebas negativas. La revisión de logs no certifica proxies o trazas externos.
