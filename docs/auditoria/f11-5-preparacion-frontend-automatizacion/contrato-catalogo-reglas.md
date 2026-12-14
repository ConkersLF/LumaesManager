# F11.5 · contrato catalogo reglas

Se conserva list y se añade catalogPage para aplicar búsqueda parcial sin distinción de mayúsculas sobre nombre, publicación y SKU. Clasificación y configuración se calculan antes de paginar. Desempate por id. El servidor carga productos y reglas del ámbito para resolver precedencias. El coste crece con el catálogo autorizado y requiere revisión antes de volúmenes comerciales.

Las revisiones se agregan con actor de sesión, motivo, request único y expected por slot. El segundo slot requiere existencia previa. Desactivar no borra el historial. Instrucciones y plantilla son campos opcionales de una regla de grabado. El mecanismo existente considera las reglas con instrucciones especiales o referencia particular como revisión manual. Nunca reclasificar unknown o ambiguous como standard. Ver handoff-ui-v11-productos-reglas.md.
