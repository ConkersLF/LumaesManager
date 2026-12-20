# F10.2B.2B.1 · Causa raíz confirmada

En el checkpoint, Test-SecretVolumePermissions formaba una cadena PowerShell entre comillas simples que contenía `set -e; stat -c "%u:%g %a %n" /keys/web/config ...`. La pasaba como último argumento nativo después de sh -c. La línea 47 reaccionaba al código distinto de cero.

En un servicio efímero de Compose sin red, con raíz de solo lectura y ruta sin secretos /etc/hosts, se sustituyó el punto de entrada por Node para observar la separación exacta de argumentos. Windows PowerShell 5.1.26100.10248 entregó tres fragmentos.

~~~text
set -e; stat -c %u:%g
%a
%n /etc/hosts
~~~

El shell recibió como texto ejecutable únicamente el primer fragmento. Los restantes ocuparon parámetros posicionales de sh -c. stat recibió formato pero ningún operando, imprimió missing operand y terminó con 1. La reproducción con echo confirmó que el comando se detenía después de %u:%g. No hay variable Linux que aporte la ruta en esa instrucción. La causa es la pérdida de agrupación de las comillas internas durante el paso de argumentos nativos de PowerShell 5.1.

Este error no prueba que falten archivos. La existencia y consistencia se comprobaron por separado en la instalación real.
