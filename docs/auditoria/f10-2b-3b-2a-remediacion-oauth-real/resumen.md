# F10.2B.3B.2A · Remediación del incidente OAuth · 17 de diciembre de 2026

**GO técnico para la corrección aislada. NO-GO para otro intento real hasta confirmar revocación externa, nueva autorización del propietario y controles previos.** No se inició 3B.3, 4 ni F13.3.

El proveedor respondió una vez. El rechazo se produjo después del canje y antes de validar la identidad. El campo recibido no puede reconstruirse. Se corrigieron las reglas de interpretación, la trazabilidad de los rechazos y la separación entre evidencia interna y consumo externo.

Cambios en infrastructure/commercial/{oauth,egress,server}.cjs y apps/api/test/commercial-environment.test.ts. Imagen lumaescommercial:f10-2b-3b-2a sin desplegar. 792 pruebas, 79 escenarios históricos, 14 Chromium y 13 POSIX aprobados. [Resultados](resultados-regresion.md) · [Imagen y huellas](imagen-corregida.md) · [Guía futura](guia-segundo-intento.md).

Se revisaron AGENTS, CHANGELOG, PROJECT_STATUS, HANDOFF, ROADMAP y los 18 documentos del primer intento. La referencia d663dafeca42dd5b4b6214a7779bf5c6a30de5d3 conserva los cambios posteriores en el árbol de trabajo. Sin commit ni etiqueta Git.
