# F12.6.1 · seguridad acceso local

Se negoció TLS 1.3 con el certificado efímero del ingreso desechable. Host con puerto equivocado, Origin ausente, Origin ajeno y Sec-Fetch-Site cross-site dieron 403. La misma petición del origen permitido sin sesión dio 401. Una primera sonda con otro nombre de host fue rechazada en TLS antes de llegar a HTTP. Se conservó la verificación TLS y se repitió con el mismo nombre y puerto indicado en Host distinto.

El login OWNER creó la cookie Secure y HttpOnly con prefijo __Host- sin Domain. Se aisló __Host-audit136 de __Host-f12local. Los navegadores usaron perfiles separados y autorización SPKI limitada al certificado de prueba. Sin confianza global. El ingreso admite solo la web y reenvía Content-Length para POST. El contrato validó tamaño en bytes y 413. STOP produjo 403 en la bandeja, SNAPSHOT volvió a permitir lectura. Logout devolvió 401 en BFF y la ruta protegida redirigió a /login. No se publicaron bases, API, Redis ni proveedores.

