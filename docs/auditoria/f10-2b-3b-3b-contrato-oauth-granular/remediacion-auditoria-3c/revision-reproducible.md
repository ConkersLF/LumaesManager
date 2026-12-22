# Revisión reproducible e imagen separada para validación sintética

## Imagen Docker construida por separado (Sección 20)

Para validar en Linux las correcciones en contenedores sin tocar la imagen comercial actualmente desplegada (`lumaescommercial:2a`) ni reiniciar `lumaescommercial`, se construyó una imagen con etiqueta dedicada:

- **Etiqueta:** `lumaescommercial:f10-2b-3b-3c-remediacion`
- **Digest / ID (`sha256`):** `sha256:390fc1c432831d0ce9d350eebbe1167eb44a00676042a0947dd2e9e1070331a9`
- **Estado de construcción (`docker build`):** `BUILD_IMG_EXIT=0`
- **Controles POSIX en nueva imagen (`verify-provision.test.cjs` bajo `--tmpfs --network none`):** `13/13 PASS` (`NEW_IMG_POSIX_EXIT=0`).
- **Despliegue sobre producción:** **NO realizado** (`lumaescommercial` continúa corriendo sus 7 contenedores sin cambios).

## Huellas SHA-256 de archivos críticos comerciales

| Archivo (`infrastructure/commercial/`) | Estado en remediación | SHA-256 |
| :--- | :--- | :--- |
| `scope-policy.cjs` | Modificado (`H-02`, `H-03`, `scopes-3c-v1`) | `D12C6FE19A6805664DF889F7717D84E40B1850ED9C0949685540E0A8BAC307E5` |
| `scope-review.cjs` | Modificado (`H-04` selección/estados/CLI) | `430D64306A25A3D6D389A063A0259B6B562180DCA873271BBE4870EC45F1A823` |
| `admin.cjs` | Modificado (`H-04` recifrado `flows.scope` en `rekey`) | `37199DB126D8038288E43364869E0F654BF89F0CFEC312D6BA4B98F43CC8B9CD` |
| `oauth.cjs` | Sin cambios | `C179813942D86639D95D7FF0E5A330AAEC6FA73775EA63E035CAAE9536F39CF6` |
| `egress.cjs` | Sin cambios | `8A6D4BDD4A8420474F67F98F9C53CE0CB02FF575311800BB38A9CF010F33DB5F` |
| `common.cjs` | Sin cambios | `808CE0BA18235B62DC46B37531706F91B9523839C017DAE6761A3D3C5590CFA3` |
| `server.cjs` | Sin cambios | `DDFD6F0504550049C0E74DDF72D246440C0794D562A3936B5F04F84AD2FF5A13` |
| `schema.sql` | Sin cambios | `2C9696FF782818175C4D210FE877551EC9F58CD6E097FE3EDF768D89E04D3DD1` |
| `guard_v3.sql` | Sin cambios | `1B6CDB44B285B707A4A1965D9B7F77FB181FB7055B0E2DA92A585F4A4D37B5F5` |

## Dependencias e invariantes verificados

- **Sin commits ni etiquetas nuevas:** no se ejecutó `git commit`, `git tag`, `git push`, `git reset` ni `git clean`.
- **Migraciones y extensiones preservadas:** se mantienen intactas las `18` migraciones Prisma y las extensiones `f131.sql`, `f132.sql` y `f1371a.sql`.
