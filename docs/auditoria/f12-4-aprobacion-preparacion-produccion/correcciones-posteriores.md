# F12.4 · correcciones posteriores

Ante una nueva PieceRevision la huella deja de coincidir. Se conserva la decisión anterior, se bloquean las acciones y se suspenden todos los ordinales de la liberación anterior. Para acotar diferencias se comparan los ids de instrucciones del historial y las versiones de pieceHistory mediante pieceRead. Por prudencia no se traslada ninguna unidad verificada.

Una nueva evaluación guardada y una decisión humana APPROVE con restart verdadero son necesarias si hubo liberación. Después se requiere otra RELEASE. Este reinicio integral abre intentos nuevos. No existe rescate selectivo de piezas anteriores. Si ya se grabó algo, el registro sigue visible en workHistory. La decisión de reiniciar exige revisar físicamente el trabajo anterior fuera del sistema.

