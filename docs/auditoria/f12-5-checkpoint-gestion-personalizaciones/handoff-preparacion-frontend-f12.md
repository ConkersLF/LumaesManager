# F12.5 · handoff preparacion frontend f12

## Propuesta acotada para F12.6

1. Definir el contrato compartido de bandeja agregada y sus respuestas tipadas, sin inventar aún una ruta. Resolver venta, publicación, estado, cobertura, revisión, incidencias y fechas en servidor. Exigir aislamiento comercial y paginación estable. Probar totales independientes de la página.
2. Extender la consulta histórica para seleccionar una liberación concreta y devolver ordinales paginados con estado físico, intento y última revisión aplicable. Evitar reconstrucciones por fila en el navegador. Medir el diario fragmentado antes de añadir índices o instantáneas.
3. Crear fixtures navegables mediante mecanismos de dominio, con anillo temporal de testing separado y datos de mensajes, correcciones, liberaciones, incidencias y cierre. Comprobar el lanzador con perfil privado descartable y las 18 migraciones. No reutilizar perfiles del propietario.
4. Consolidar tipos de respuesta, errores, motivos cerrados, límites de tamaño y ejemplos de reintentos. Verificar sesión revocada, contexto y versión obsoletos, doble clic, ausencia de clave y diseño pendiente. Aceptar solo si las cuatro vistas pueden construirse sin lógica de dominio en React.

## Mejora separada

La recuperación selectiva no es necesaria para las primeras interfaces si explican el reinicio integral. Recomiendo resolverla o aprobar explícitamente la política de reinicio antes de operar con piezas reales. Requiere comparar instrucciones efectivas autenticadas de ambas versiones, unidad y variante, diseño y requisitos. Preservar liberación e intento originales, exigir decisión humana, impedir doble conteo y suspender ante cualquier incertidumbre. No se implementó en este checkpoint.

