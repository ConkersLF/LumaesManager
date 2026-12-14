# Precedencia

1. Validar datos mínimos y cantidad positiva. Restringir catálogo y reglas al ámbito exacto.
2. Sin publicación configurada, devolver unknown. Si existen variantes conocidas pero falta su identidad, devolver unknown incluso con predeterminado.
3. Contrastar el SKU aportado únicamente con el de la fila identificada. Una discrepancia produce ambiguous. Nunca buscar una regla por SKU aislado.
4. Elegir la mayor versión vigente por serie. Si existe una configuración específica gobierna sobre la base. Su desactivación impide heredar accidentalmente la general.
5. Si no hay serie específica, considerar sólo bases marcadas como predeterminadas. Una variante no registrada requiere además unknownVariants explícito.
6. Sin candidatas activas, devolver unknown. Con varias candidatas activas del mismo nivel, ambiguous aun si hoy coinciden sus clases. La decisión es conservadora porque podrían diferir sus instrucciones. Con una única candidata, registrar su id y versión.

Ejemplos iniciales. MLM101 con variante 1 da engraving por especificidad, variante 7 da standard por predeterminado y variante 99 da unknown. MLM106 con variante 6 da ambiguous. No se usan nombres, coincidencias parciales, aprendizaje automático ni prioridad por orden de llegada.
