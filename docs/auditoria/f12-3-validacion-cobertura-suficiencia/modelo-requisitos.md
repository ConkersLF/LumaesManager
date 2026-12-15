# F12.3 · modelo requisitos

PieceRequirement se vincula a un id exacto de CatalogRule dentro del scope. design y additional delimitan qué campos se admiten. Las descripciones y títulos no establecen obligatoriedad. Una revisión nueva de regla necesita su propia configuración.

alternatives reúne entre una y cuatro opciones. Basta satisfacer por completo una opción. Cada una exige entre uno y ocho campos distintos. exclusions admite hasta doce parejas incompatibles. Solo se aceptan claves de PieceFields que la regla permite. Con adicionales se admiten name, text, phrase, date, logo, design, file y notes.

Ejemplos sintéticos de configuración

```json
{"alternatives":[["name","date"]],"exclusions":[]}
```

```json
{"alternatives":[["text"],["logo","file"]],"exclusions":[["text","logo"]]}
```

El administrador OWNER usa pieceRequirements con expected desde cero. Se registra id, versión, actor e instante de forma inmutable. Si no existe configuración válida, NO_REQUIREMENTS exige revisión. No se modifican las reglas comerciales existentes.

