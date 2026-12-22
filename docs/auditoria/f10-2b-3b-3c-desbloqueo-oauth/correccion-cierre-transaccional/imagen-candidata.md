# Imagen candidata

lumaescommercial:3c-close-01
ID sha256:05f0b7d4399953b14aa372733c256d5ec937535cd7eefb550b5016b67eeb9cde

Base conservada lumaescommercial:3c-identity-remediacion-02 con ID sha256:78ed501017b120060a298a5f6ea19f01092082c005c82e7b1066e26d1842364a. Misma cadena de dependencias sin instalación. Reconstruir con otra etiqueta desde la raíz, tras comprobar el ID base.

~~~powershell
"FROM lumaescommercial:3c-identity-remediacion-02`nCOPY *.cjs *.sql /workspace/commercial/" | docker build --network none -t lumaescommercial:3c-close-review -f - infrastructure/commercial
docker run --rm --network none -w /workspace/commercial lumaescommercial:3c-close-review sha256sum admin.cjs oauth.cjs egress.cjs server.cjs scope-policy.cjs
~~~

~~~text
1b5d8de40ed03320848664f5081a55b7e2fc3af37e264b82992cae6efa353c9c  admin.cjs
fbcb320497b4b9b4735a4f918afeabc31f6a8dc64ac8be1017e7855c9a9d09fa  oauth.cjs
f7d67d91a3fce07b08bfbbb8568bfd7e37637800b27ec95dd6169b139416fac8  egress.cjs
6d19bc8a6f267477530718c8c3f118995d376a362911372164977f22a6e1bae1  server.cjs
df1506c0542a4b692673f0e3a582d9cdfa5e2ac5a08f3c49d0257d9bcd505c57  scope-policy.cjs
~~~

compose.commercial.close-3c.yaml selecciona la misma etiqueta para API, Web, Egress, Migrate, Provision, Proxy y Receiver. No activa la política. La revisión debe comprobar también el ID efectivo, pues la guarda del controlador comprueba etiqueta y simetría de configuración.
