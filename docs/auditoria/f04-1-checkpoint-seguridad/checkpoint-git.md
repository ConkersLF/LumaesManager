# Registro Git local

| Elemento | Valor |
|---|---|
| Rama | main |
| Padre y destino de checkpoint-f02-estable | 2a1863d261360fdf609d1916e07ce0cdf5bab7a9 |
| Objeto anotado F02 conservado | 1d810a49b59f5d7c45357db0dc667fe109d95940 |
| Commit F03 + F04 | 9557e09b597b6fd5483e67db65754cfa0433718f |
| Árbol validado | 0125a3b1176778bee35675837e61d317263721ba |
| Etiqueta anotada local | checkpoint-f04-seguridad |
| Objeto anotado F04 | 6ab6c0301299f9577a37e65ed418bedfd5ce1956 |
| Blob pnpm-lock.yaml | 418c385c778ea758385b4387add4d8a1973e84e8 |

Mensaje exacto

~~~text
feat: consolidar aislamiento de ambientes F03 y autenticacion administrativa F04
~~~

El índice inicial no contenía cambios preparados. Se seleccionaron 73 rutas literales con git --literal-pathspecs add y se contrastaron con el inventario. Se revisaron todas las entradas mediante git ls-files y git cat-file --batch. Se comprobaron 1,768 inserciones y 134 eliminaciones de líneas. git diff --cached --check señaló retornos CR al final de línea. Con cr-at-eol no quedaron avisos. No se editaron los originales. La sexta migración tenía finales mixtos en origen y se materializó con LF conforme a los atributos del repositorio.

Se verificaron el árbol del commit, el clon y los resultados antes de git tag -a. git cat-file confirmó tipo tag y git show-ref --tags -d confirmó ambos destinos. git fsck --full en origen finalizó sin errores. No se cambió el remoto del propietario ni se publicó nada. Los informes F04.1 se generan después del commit.
