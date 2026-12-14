# API administrativa local

POST /api/admin/catalog en web:3000. El BFF usa /admin/catalog en Fastify. Contenido application/json de hasta 4096 bytes, sesión F04 vigente de propietario y mismo origen privado. Se conserva el control de generación, ambiente, señal SNAPSHOT y acción interna. No enviar negocio, aplicación, vendedor, plantilla, texto, conversación, pago ni destinatario. Las cinco operaciones se habilitan sólo en el perfil de prueba.

| op | Entrada | Efecto |
|---|---|---|
| evaluate de F11.1 | orders y request | Clasifica de una a cincuenta órdenes visibles |
| decisionPreview | request | Evalúa y previsualiza el posible borrador sin persistir |
| decide | request | Crea decisión o devuelve la vigente equivalente |
| decisionCurrent | request | Última decisión de esa evaluación, incluso si caducó |
| decisionHistory | request | Hasta 50 decisiones de esa evaluación |
| decisionReview | Sin request | Hasta 50 bloqueadas o en revisión vigentes del ámbito |

Ejemplos ficticios de invocación consecutiva.

```json
{"op":"evaluate","orders":["8","81"],"request":"00000000-0000-4000-8000-000000000001"}
```

```json
{"op":"decide","request":"00000000-0000-4000-8000-000000000001"}
```

Ejemplo parcial con evidencia insuficiente.

```json
{"state":"WAITING_DATA","reason":"missing_evidence","draft":null,"automationAllowed":false,"commercial":false,"source":"contract"}
```

200 respuesta válida, también en espera o bloqueo. 400 parámetros no admitidos. 401 sesión ausente o revocada. 403 origen, ámbito, generación o autorización denegados. 404 referencia inexistente o ajena. 409 versión o reutilización incompatible del catálogo. 413 tamaño fuera de rango. 503 dependencia o conflicto de infraestructura. Sin caché. No existe operación send.
