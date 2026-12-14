# Contratos de administración

Entrada privada POST /api/admin/catalog en web:3000. El BFF remite POST /admin/catalog a Fastify. Todas las operaciones usan JSON de hasta 4096 bytes, sesión F04 del propietario, origen exacto y perfil de frontend privado. No se reciben el negocio, la conexión, el ambiente ni el vendedor del navegador. No se admiten parámetros de consulta. Las respuestas correctas incluyen source contract, commercial falso y automationAllowed falso.

| op | Parámetros | Resultado |
|---|---|---|
| install | Ninguno | Inicialización explícita y repetible del catálogo sintético vacío |
| list | Ninguno | products, history, conflicts y pending |
| preview | item, quantity, variation y sku opcionales salvo item y quantity | line según la regla vigente. quantity puede ser null |
| revise | product, expected, request, active, kind y reason | id de revisión y version |
| evaluate | orders y request | Evaluación persistida de órdenes de la generación |
| history | request | Resultado histórico de esa evaluación |

revise recibe el estado completo. expected es un entero, cero al crear. request es UUID nuevo por intención. slot toma 1 por defecto y 2 sólo para editar un conflicto ya existente. unknownVariants es booleano para bases. En engraving se exige design. additional es booleano, instructions y template son opcionales. reason y textos locales admiten letras, dígitos, espacios y puntuación sencilla hasta 120 caracteres. Para desactivar enviar el estado con active falso y la versión esperada. No enviar datos personales.

200 éxito. 400 forma, campo o formato inválido. 401 sesión ausente, vencida o revocada. 403 origen, rol, ámbito o control cerrado. 404 recurso no visible. 409 versión o repetición incompatible. 413 tamaño ausente o fuera de rango en BFF. 503 dependencia no disponible. Sin caché. No existe un endpoint para alterar Mercado Libre, vender ni enviar mensajes.
