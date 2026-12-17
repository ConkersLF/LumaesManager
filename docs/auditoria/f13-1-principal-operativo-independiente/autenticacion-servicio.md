# F13.1 · autenticacion servicio

El ensayo crea una pareja Ed25519 en un proceso Node 24 con --permission, sin variables heredadas ni credenciales administrativas. Solo emite clave pública y firmas por tuberías. El responsable de aprovisionamiento instala el verificador público en el volumen de control. La API lo lee en el alta. No se permiten verificadores procedentes del cuerpo HTTP.

El mediador verifica la firma sobre los bytes JSON exactos, con conjunto de campos cerrado y plazo máximo de 30 s. Se vinculan fase, instancia, trabajo, versión, ámbito, capacidad y principal. Se usa unicidad del trabajo para rechazar repetición y la instancia debe coincidir al confirmar. La firma no cifra, por lo que el ensayo usa comunicación local privada y no transporta datos de compradores.

La clave solo vive durante la prueba. El controlador de pruebas es privilegiado y de confianza. El aislamiento del proceso Node no sustituye un contenedor dedicado o custodia permanente frente a código hostil. El futuro trabajador no debe recibir la conexión de aplicación, la cuenta humana ni el montaje escribible del controlador.

