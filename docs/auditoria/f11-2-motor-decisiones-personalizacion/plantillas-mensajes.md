# Plantilla local versionada

Nombre interno Solicitud local. Propósito engraving. Variable obligatoria y única productos. Plantilla determinista de referencia en decision-engine.ts.

> Hola, gracias por tu compra. Para personalizar {productos}, ¿nos compartes los datos del grabado de cada pieza? Si varias llevan el mismo diseño, indícanos cuáles.

DecisionTemplate conserva id, ámbito, actor, fecha, nombre, propósito, versión, actividad, texto, variables y techo. En el ensayo se usó v1 activa, v2 inválida para la prueba negativa y v3 restaurada como revisión nueva. La validación exige igualdad con el texto aprobado. Rechaza cualquier código, campos extraños, texto libre, secretos o sustituciones distintas. Las variantes inválidas sólo se introdujeron en la base de prueba para comprobar el rechazo. No se permite editar texto desde Web.

El máximo SQL de 350 es una cota de laboratorio. El fixture usa 320 y el motor toma el mínimo entre plantilla y restricción observada, contando puntos de código. En [mensajería posventa](https://developers.mercadolibre.com.mx/es_ar/descarga-de-categorias/mensajeria-post-venta) y [motivos de contacto](https://developers.mercadolibre.com.mx/es_ar/elige-tipo-de-servicio/motivos-para-comunicarse) se describen límites y casos condicionados por opción. No es un permiso universal de 350 caracteres. Antes de otra fase se deberán confirmar canal, motivo, opciones, cantidad disponible, forma de conteo y límites efectivos.
