# F13.2 · aislamiento mediador

El agente usa Docker con red none, raíz de solo lectura, capacidades Linux retiradas y no-new-privileges. Solo recibe el material de firma sintético en lectura, la referencia de concesión y el socket compartido. El proceso rechaza configuración SQL o Redis heredada. No recibe el entorno de la API ni montaje de control, OAuth, respaldo, datos de comprador o cuenta administrativa.

El aprovisionador inicial crea la identidad estable en un volumen Linux, el verificador en control y un certificado de laboratorio con confianza privada. El cliente administrativo se ejecuta por separado en la red de web y no recibe la clave de servicio. El mediador recibe configuración de aplicación filtrada, anillo de prueba del adaptador F08 y control en lectura. El proveedor solo conoce su TLS y su modo de prueba.

El mediador permanece dentro del dominio de confianza de la aplicación. El rol lumaes_app dispone de más permisos que la operación de recuento o proyección. El siguiente endurecimiento requiere roles SQL específicos, custodia duradera y aislamiento frente a un administrador del host comprometido. El proceso de pruebas con acceso a Docker queda fuera de los servicios continuos.

