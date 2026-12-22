# Contrato OAuth

Solicitar autorización por estado y PKCE S256 con callback fijo. No se envía un conjunto literal scope. Aunque RFC 6749 admite omisión si coincide con lo solicitado, aquí no se puede demostrar esa equivalencia. Una omisión resulta en scope_omitted y cero consultas de identidad. El refresh es obligatorio para custodia, pero su presencia no demuestra offline_access. El canje HTTP 200 por sí solo no concede custodia.
