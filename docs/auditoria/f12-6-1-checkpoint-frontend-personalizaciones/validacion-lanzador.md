# F12.6.1 · validacion lanzador

El BAT pasó de cmd a Windows PowerShell y a las tareas de PowerShell 7. En el clon desechable solo se admitieron las opciones 9–16 y sus modos directos F12. Se comprobó disponibilidad de Docker. Mantener ocupado el mutex produjo código 1 y el aviso de operación en curso. La ejecución normal posterior funcionó.

| Opción | Ensayo |
|---|---|
|9|--f12-start instaló y después reinició sin recrear la muestra|
|10|El menú abrió un perfil aislado de Chrome. El proyecto ya prioriza Chrome por solicitud del propietario. Edge se probó por separado|
|11|--f12-update reconstruyó y respaldó antes de migrar, con huellas operativas iguales|
|12|Cancelación y confirmación afirmativa solo en lumabat136|
|13 y 14|Menú de estado y registros clasificados sin error|
|15|--f12-check comprobó lectura y custodia|
|16|--f12-stop conservó los volúmenes|

Modos directos, código y segundos en orden de ejecución.

```text
bat-start 0 83.8013907
bat-stop 0 9.8730214
bat-start 0 35.3318584
bat-update 0 46.6703796
bat-check 0 6.6029083
bat-stop 0 8.9552637
```

No se ejercieron las opciones antiguas sobre proyectos del propietario.

