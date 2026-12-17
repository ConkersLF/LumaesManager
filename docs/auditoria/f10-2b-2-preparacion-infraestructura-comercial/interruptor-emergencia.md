# F10.2B.2 · Estados y corte

|Estado|Alcance máximo|
|---|---|
1 Deshabilitado|Sin tráfico
2 Preparación actual|Solo ensayos aislados
3 Autorización|Canje e identidad con permiso efímero
4 Lectura|Recursos concretos concedidos
5 Monitoreo|Consultas acotadas sin cambios externos
6 Observación|Avisos en espera, sin transmisor
7 Mensajería|Requiere otra revisión y autorización
8 Automatización|Bloqueada hasta fases específicas

Ningún avance por navegador, posesión de token o reinicio. Exigir aprobación del servidor, concesión vigente, generación, binding y ámbito coincidentes. Mantener market_disabled. SNAPSHOT permite inspección de la instantánea local sin nuevos efectos comerciales. STOP prevalece.

Corte futuro por el operador. Activar STOP en el control protegido, denegar egreso, invalidar generación, cerrar concesiones y suspender canje, renovaciones y trabajadores. Preservar cola y base. Si falla recepción, devolver 503. Revisar solicitudes en vuelo, marcar inciertas y evitar reenvío. Revocar en proveedor por el propietario si hay compromiso. Conservar auditoría saneada, contrastar contadores y volver a SNAPSHOT solo tras revisión. No detener el túnel de rem. STOP distribuido no está resuelto.
