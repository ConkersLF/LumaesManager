# Instrucciones de verificación y recuperación desde el checkpoint

## 1. Verificar localmente la integridad del undécimo checkpoint

```powershell
cd D:\Desarrollo\LumaesManager
git verify-tag checkpoint-f10-2b-prepublicacion-comercial 2>$null; git show --stat checkpoint-f10-2b-prepublicacion-comercial
git fsck --full --no-dangling
git diff --name-only checkpoint-f10-2b-prepublicacion-comercial
```

## 2. Exportar o desplegar desde esta revisión exacta

- Para reconstruir en el mismo equipo o en un futuro servidor Linux `Ubuntu Server 24.04 LTS` partiendo estrictamente del código auditado (sin informes posteriores):
  ```bash
  git archive --format=tar.gz --prefix=lumaes-checkpoint-11/ checkpoint-f10-2b-prepublicacion-comercial -o /ruta/externa/lumaes-f10-2b-prepublicacion.tar.gz
  ```
- O crear un clon limpio local solo de lectura sobre la etiqueta sin tocar `rem.lumaes.store` ni `.local/`:
  ```powershell
  git clone --branch checkpoint-f10-2b-prepublicacion-comercial --depth 1 D:\Desarrollo\LumaesManager <ruta_clon_limpio>
  ```

## 3. Publicación al remoto por el propietario (cuando lo decida)

```powershell
git push origin main
git push origin checkpoint-f10-2b-prepublicacion-comercial
```
*(Opcional antes del push: el propietario puede decidir si deja los 9 informes de `docs/auditoria/checkpoint-f10-2b-prepublicacion-comercial/` fuera de `d663daf` conforme al historial previo o si los agrega posteriormente.)*
