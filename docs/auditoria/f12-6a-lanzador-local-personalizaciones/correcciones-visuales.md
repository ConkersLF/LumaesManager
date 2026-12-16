# F12.6A · correcciones visuales

Se contrastaron los casos de las evidencias 09, 10, 14 y 16 de la entrega v18 con la implementación. Los indicadores seguían renderizándose bajo el aviso de recuperación. El estado indefinido de una respuesta incierta podía interpretarse como fresco. El distintivo de la liberación dependía de current incluso con canWork=false.

ContractWorkApprovalClient y ContractWorkProductionClient conservan el aviso y ocultan indicadores y operaciones durante la recuperación sin lectura fresca. WorkApprovalDialogs exige una respuesta fresca para presentar el estado y descartar la propuesta. Se conserva el mecanismo de reenvío exacto con UUID original. La autorización de trabajo presentada por work-production-contract requiere correspondencia de la liberación, canWork y ausencia de finalización. La liberación terminada muestra Trabajo finalizado y sin operaciones físicas disponibles. Se mantienen las distinciones de suspensión e historial.

En Edge se interceptó el POST de aprobación de 86006 con 409, se demoraron las consultas posteriores y se respondió 503. Se observaron el estado de carga y el error con indicadores ocultos. En 86009 se seleccionó el primer ordinal y se interceptó ENGRAVE con 503. El UUID de la propuesta se mantuvo. Tras retirar las intercepciones, ambas consultas mostraron estado fresco. Se probó el rechazo de sesión tras logout por separado. Las intercepciones no escribieron acciones de esas ventas. Sin cambios en backend ni BFF.

