# F10.2B.2 · Introducción privada de credenciales

Procedimiento reservado al propietario en un futuro host Linux dedicado, con disco cifrado, consola privada sin grabación y sin asistentes ni pantalla compartida. No ejecutar en el laboratorio. El Client ID público 1932960715884204 se fija como texto en la configuración privada del coordinador. El retorno exacto está en [OAuth](preparacion-oauth-real.md).

Solo en la primera instalación vacía, sin material ni datos previos, crear un directorio exclusivo mediante una consola administrativa local. El grupo lumaes-oauth debe existir previamente y pertenecer únicamente al lector autorizado. Si el directorio existe, detenerse y revisar recuperación. Usar Python 3 con terminal interactiva. El siguiente procedimiento solicita el valor sin eco y lo escribe una sola vez. No pegar el valor en un comando.

~~~bash
sudo python3 - <<'PY'
import os, grp, getpass, warnings
warnings.simplefilter('error', getpass.GetPassWarning)
gid = grp.getgrnam('lumaes-oauth').gr_gid
path = '/etc/lumaescommercial/oauth'
os.umask(0o077)
os.mkdir(path, 0o700)
os.chown(path, 0, gid)
os.chmod(path, 0o750)
value = getpass.getpass('Client Secret privado del propietario > ')
if not value or value.strip() != value or not value.isascii() or not value.isprintable():
    raise SystemExit('Entrada inválida. Revisar el directorio antes de continuar.')
with open(path + '/client', 'xb') as f:
    f.write(value.encode('ascii'))
    f.flush()
    os.fsync(f.fileno())
    os.fchown(f.fileno(), 0, gid)
    os.fchmod(f.fileno(), 0o440)
PY
~~~

El directorio padre /etc/lumaescommercial debe ser de root y no escribible por terceros. Leer el secreto directamente en DevCenter y teclearlo en el prompt privado. No usar chat, historial, variables públicas, capturas ni archivos del proyecto. Si hay error no sobrescribir archivos. Proteger también la entrada de consola y el historial del portapapeles.

Para una base nueva, aprovisionar por separado dos claves aleatorias independientes de 32 bytes con CSPRNG del gestor de secretos, identificador versionado y copia cifrada fuera del host, una para custodia y otra para PKCE. No crear claves si existen filas cifradas o falta el inventario. Aprovisionar credenciales independientes para base y Redis. Montar mediante secrets de Compose solo en los lectores necesarios y verificar UID y GID efectivos y modo de solo lectura desde el contenedor. El coordinador deberá leer /run/secrets/client. Esta integración está pendiente. Validar solo presencia, versión y prueba criptográfica local, sin imprimir longitud ni contenido. Probar restauración aislada y denegación desde web y receptor antes de autorizar.
