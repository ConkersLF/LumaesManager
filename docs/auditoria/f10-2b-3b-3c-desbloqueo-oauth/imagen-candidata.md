# Imagen candidata

Etiqueta lumaescommercial:3c-identity-49421b6-01

ID sha256:3f35dad4850b881e9dce48e17cd5b62a9c3642df3c0158b20b91b4d6bfc7d975

Base local lumaescommercial:f10-2b-3b-3c-remediacion con ID sha256:390fc1c432831d0ce9d350eebbe1167eb44a00676042a0947dd2e9e1070331a9. Node v24.22.3 y dependencias de la base, sin instalaciones. Docker build --network none con contexto infrastructure/commercial y COPY *.cjs *.sql /workspace/commercial/. El overlay infrastructure/docker/compose.commercial.identity-3c.yaml solo propone etiquetas de API y Egress. No habilita el indicador. No aplicar. Sin DDL nuevo.

SHA-256 en la imagen y el árbol local, coincidentes:

~~~text
02c336a0591cc83f5cc2be27aa6b0b2d65b44afd06d78a80cdd16c1a6f387377  admin.cjs
e6b8b2a698d95a29883d28799f7b63942ac92883722690ad936b183e9aa55167  scope-policy.cjs
430d64306a25a3d6d389a063a0259b6b562180dca873271bbe4870ec45f1a823  scope-review.cjs
8d82fafd31f0587cc21d15bfd19ea235f92b671fbe0b7b8f77b44d49ef148bf9  oauth.cjs
37aa18d376ca0059ba46c392612e47446aca8e4a395d140044780af598441bd5  egress.cjs
~~~
