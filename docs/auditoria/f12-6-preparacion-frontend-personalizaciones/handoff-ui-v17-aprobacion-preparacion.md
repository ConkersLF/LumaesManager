# F12.6 · handoff ui v17 aprobacion preparacion

POST /api/admin/catalog. En 86019 revisar workMessages y abrir explícitamente replyContent. Si cambia el plan, guardar pieceSave con notices y comprobar de nuevo el aviso. Enviar REVIEW con notice, reason INCORPORATED o UNCHANGED según decisión. PARTIAL, CORRECTION, AMBIGUOUS e INTERVENTION dejan revisión abierta. Consultar workHistory con action REVIEW. No marcar leído ni enviar mensajes.

En 86006 consultar assessmentPreview y confirmar assessmentSave con expected igual a su fingerprint. Comprobar SUFFICIENT, saved y pago. Consultar workStatus. Ejemplo de confirmación humana con valores que deben sustituirse

```json
{"op":"workApply","sale":"86006","action":"APPROVE","reason":"CHECKED","human":true,"expected":0,"fingerprint":"HUELLA_ACTUAL","request":"00000000-0000-4000-8000-000000000003"}
```

Tras el recibo volver a workStatus. En 86007 pedir RELEASE como acción separada con nuevo UUID y sin human. En 86008 pedir PREPARE con line, ranges [[1,5],[9,10]] y count 7, previa confirmación de alcance. Cada paso requiere nueva versión y huella. Para REJECT y CORRECT especificar fields y motivo del contrato-aprobacion-preparacion.md. Para SUSPEND mostrar el efecto sobre toda la liberación. Un 409 exige reconciliar. Para respuesta perdida seguir idempotencia-conflictos.md. Una liberación precedente requiere consentimiento de reinicio integral antes de aprobar.
