# Registro local F06.1

Rama main. Al inicio, el índice estaba sin cambios preparados. La revisión parte de checkpoint-f04-seguridad y conserva los dos objetos anotados anteriores.

| Referencia | Objeto anotado | Commit |
|---|---|---|
| checkpoint-f02-estable | 1d810a49b59f5d7c45357db0dc667fe109d95940 | 2a1863d261360fdf609d1916e07ce0cdf5bab7a9 |
| checkpoint-f04-seguridad | 6ab6c0301299f9577a37e65ed418bedfd5ce1956 | 9557e09b597b6fd5483e67db65754cfa0433718f |
| main · checkpoint-f06-integracion-oauth | c52bf0808abad7a2daf8263ea131f9e7e5952692 | 5ef8c0ae0d7a9f035ba8a3f825181f3d02397f88 |

Mensaje del commit local

~~~text
feat: consolidar OAuth PKCE F05 y custodia segura de credenciales F06
~~~

Árbol 1e7a93b62bffd4c74d45c3a585a3ede116d76d90. Se prepararon 44 rutas explícitas con git --literal-pathspecs add. La revisión incluyó git diff --cached, comprobación de espacios con cr-at-eol y comparación completa mediante git ls-files y git cat-file --batch. Se registraron 1437 líneas añadidas. La comparación de bytes con el índice identificó 93 diferencias exclusivas de finales de línea en origen y 180 en el checkout Windows independiente. Sin cambios en PNG. El árbol confirmado coincide con el revisado y git fsck --full terminó sin errores.

Inicialmente se retuvo la etiqueta por el criterio de state. Tras la [resolución](resolucion-criterio-oauth.md) se comprobó que no existía y se creó la etiqueta local anotada. git cat-file verificó tipo tag, git show-ref --tags -d confirmó los tres destinos y git fsck --full terminó correctamente. No hubo nuevo commit. Se conserva el commit sin reversión. Los informes F06.1 y su ZIP son posteriores al commit. No se publicó nada.
