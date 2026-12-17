# F13.1 · independencia sesion

El arnés usa la cuenta de la instalación sintética solamente en el controlador administrativo. El proceso hijo se aprovisiona para registrar su clave y permanece separado durante concesión, cierre de sesión, reserva, efecto y revocación. La firma no se basa en los datos del OWNER. El mediador independiente consulta PostgreSQL desde un contenedor efímero. La clave de servicio no se exporta.

Primero se venció una sesión de prueba y el BFF respondió 401. El principal siguió pudiendo reservar. Tras una nueva autenticación humana se ejecutó logout. Se detuvieron web y Redis de 138 y se comprobó que no había sesiones activas. El servicio reservó y confirmó el recuento de 60 ventas de su ámbito. El intento de despachar se denegó. Se reanudaron web y Redis para que el administrador revocara. Una reserva previa no habilitó la confirmación.

Estos ensayos no crean sesiones artificiales para el ejecutor. Para garantizar la condición inicial el controlador cierra sesiones residuales exclusivamente en la base desechable antes del login. No es un procedimiento para bases compartidas.

