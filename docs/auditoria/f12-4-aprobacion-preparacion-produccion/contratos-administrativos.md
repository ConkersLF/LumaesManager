# F12.4 · contratos administrativos

POST /api/admin/catalog a través del BFF privado. Cookie OWNER activa, mismo origen, conexión autorizada y permisos orders, messages y read. El servidor determina negocio, vendedor, generación y ámbito. Cuerpo JSON hasta 4096 bytes. Respuesta no-store. Todas las operaciones requieren sale como cadena decimal externa. Las lecturas usan page desde 1 y size de 1 a 50.

| op | Otros campos | Resultado |
| --- | --- | --- |
| workStatus | paginación | resumen, aprobaciones, liberación, estados, intentos y líneas |
| workUnits | line UUID | ordinales de la última liberación |
| workHistory | action opcional | eventos descendentes, incluidos REVIEW y RELEASE |
| workMessages | paginación | notice, state, accessible, resolution, version |
| workApply | comando | id, version, action y replay |

Los comandos exigen request UUID, expected entero de workStatus.version, fingerprint de workStatus, action y reason. Ver WorkCommand en packages/contracts/src/index.ts. APPROVE exige human verdadero y admite restart verdadero. REVIEW requiere notice. CORRECT y REJECT requieren fields y aceptan selección. PREPARE, START, ENGRAVE, VERIFY, FAIL, INCIDENT y REPLACE requieren line, ranges y count. RELEASE, SUSPEND y FINISH operan sobre la orden. Motivos en revision-administrativa-mensajes.md e incidencias-reposiciones.md. Las confirmaciones usan CHECKED.

HTTP 200 devuelve resultado o recibo repetido. 400 indica forma inválida, 401 sesión, 403 origen o autorización, 404 venta o línea ausente, 409 conflicto o transición inválida, 413 exceso de bytes y 503 fallo interno. No se ofrece acceso genérico a la base.

