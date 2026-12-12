# Persistencia

FixtureConnection contiene UUID interno, negocio y actor con claves foráneas, vendedor, aplicación, ambiente, proveedor, naturaleza, estado, versión, generación de autorización, dos sobres, identificador de clave, tipo, permiso, autorización, expiración, próxima revisión, última renovación, baja, error, UUID e inicio del intento. Las horas son timestamptz con precisión de milisegundos.

La unicidad por negocio, ambiente, proveedor, aplicación y vendedor permite actualizar una autorización existente sin duplicar el vínculo. La naturaleza es constante por CHECK. Solo se admite la aplicación fixture-f05, proveedor oauthfake, testing, vendedor 101 y permiso read. Los registros no pertenecen a IntegrationAccount. El código restringe el negocio al propietario del laboratorio y coteja sesión, negocio y rol en la transacción de alta.

FixtureAudit registra UUID, instante, evento saneado y, cuando se dispone de ellos, conexión, versión, intento y actor. El rol de aplicación puede insertar y leer eventos, sin actualizarlos. El intento queda en el historial al limpiar la reserva. Los eventos técnicos identifican al autorizador original, no a un operador humano que ejecute cada barrido. No hay tokens ni sobres en los eventos.
