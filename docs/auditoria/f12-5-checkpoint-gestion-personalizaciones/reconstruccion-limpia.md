# F12.5 · reconstruccion limpia

Clon definitivo creado mediante git clone --no-local --no-hardlinks --no-recurse-submodules. HEAD y árbol cotejados con el repositorio original. Sin alternates ni archivos locales copiados. Se comprobó integridad mediante git fsck --full y ascendencia de las ocho etiquetas anteriores. El clon inicial fallido se conservó por separado.

## Repetición en Windows con PowerShell 7 y Docker Linux

Elegir un número de bloque disponible entre 130 y 239. Desde un clon limpio del commit validado usar la misma selección en todas las fases. Ejecutar stop en finally si se iniciaron servicios. No apuntar a proyectos existentes.

```powershell
$ErrorActionPreference='Stop'
$subnet=130
& ./scripts/audit-f12.ps1 init -SubnetId $subnet
try {
  foreach ($phase in 'build','database','upgrade','migrations','services','seed','test','scenarios','bff','visual') {
    & ./scripts/audit-f12.ps1 $phase -SubnetId $subnet
  }
} finally {
  & ./scripts/audit-f12.ps1 stop -SubnetId $subnet
}
```

La construcción requiere imágenes y paquetes disponibles en caché o acceso a sus distribuidores. La instalación congelada adicional se comprueba offline en la imagen de dependencias sin red. El entorno de ejecución usa redes internas sin publicación. El seed recrea datos ficticios. Recuperar datos históricos requiere los materiales originales bajo custodia separada.

