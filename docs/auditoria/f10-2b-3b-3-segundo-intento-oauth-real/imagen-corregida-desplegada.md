# Imagen corregida desplegada (`lumaescommercial:f10-2b-3b-2a`)

## Identificación verificada por digest

| Etiqueta | ID de imagen verificado (`docker image inspect`) | Rol en el entorno |
|---|---|---|
| `lumaescommercial:f10-2b-3b-2a` | `sha256:a965c2422c786f3bcfd76d6b971e58cab1e8c08477fc68691272caa27f5896d4` | Desplegada en `api`, `web` y `egress` |
| `lumaescommercial:2a` | `sha256:e703a7966c10d1726bb23140c13e1f7e1fb391ae58b853e381d67ca6f3181871` | Conservada intacta para `proxy` y `receiver` (`sha256:dce3dbb915...`) sin reconstruir ni sobrescribir |

## Verificación de correspondencia e integridad

- Se comprobó correspondencia exacta **34/34** de los archivos locales esperados y **18/18** de las huellas internas `/workspace/commercial/*` dentro de `lumaescommercial:f10-2b-3b-2a` frente a [imagen-corregida.md](../f10-2b-3b-2a-remediacion-oauth-real/imagen-corregida.md).
- No se reconstruyó ninguna imagen ni se sustituyó la etiqueta anterior `lumaescommercial:2a`.

## Despliegue selectivo y permanencia tras cierre

1. Tras `EgressUp` y recreación selectiva (`--no-deps --force-recreate --wait api web`):
   - `lumaescommercial-api-1` = `sha256:a965c2422c786f3bcfd76d6b971e58cab1e8c08477fc68691272caa27f5896d4`
   - `lumaescommercial-web-1` = `sha256:a965c2422c786f3bcfd76d6b971e58cab1e8c08477fc68691272caa27f5896d4`
   - `lumaescommercial-egress-1` = `sha256:a965c2422c786f3bcfd76d6b971e58cab1e8c08477fc68691272caa27f5896d4`
2. Tras `OpenAuthWindow`, los tres servicios conservaron la misma imagen `sha256:a965c242...` en estado `running/healthy`.
3. Tras `CloseAuthWindow`, los tres servicios conservaron la misma imagen `sha256:a965c242...`.
4. Tras `EgressDown`, `egress` quedó detenido y removido mientras `api` y `web` permanecieron en `sha256:a965c2422c786f3bcfd76d6b971e58cab1e8c08477fc68691272caa27f5896d4` (`healthy`).
