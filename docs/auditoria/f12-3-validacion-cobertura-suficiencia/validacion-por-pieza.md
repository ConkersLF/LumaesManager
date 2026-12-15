# F12.3 · validacion por pieza

Para cada línea se crea un mapa de excepciones por ordinal y se avanza un cursor por los intervalos ordenados y disjuntos validados en F12.2. Se pasa el grupo candidato y la unidad correspondiente a composePiece. Este mecanismo conserva la precedencia común, grupo e individual. La validación usa las claves efectivas, sin exigir una fila individual.

assessmentUnits devuelve piece, complete, reasons, origin y replaced. origin identifica campos heredados de common o group. Se omiten los valores privados. La página se filtra antes de aplicar el desplazamiento. No se devuelve el plan cifrado.

