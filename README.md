# QZN Passcheck Mobile

Lector de copias cifradas de QZN Passcheck para iPhone/Safari. La web y su código pueden ser públicos; las bóvedas se importan en el dispositivo y no se envían a GitHub.

## Instalar y usar

1. Abre la dirección publicada en Safari y elige Compartir → Añadir a pantalla de inicio. Activa Abrir como app web si aparece.
2. En la app de Mac, guarda una copia cifrada `.qzn` en iCloud Drive o Google Drive.
3. En la app móvil instalada, elige la copia desde Archivos. Para Google Drive, instala su app y habilita su ubicación en Archivos.
4. Introduce la contraseña maestra de esa copia. Se verifica y se guarda únicamente su sobre cifrado en IndexedDB local.
5. Busca un acceso para consultar y copiar sus campos. Para recibir cambios del Mac, importa una copia más reciente.

La bóveda se bloquea después de un minuto de inactividad, al pasar a segundo plano y al recargar. Este lector no modifica ni sincroniza la bóveda original. Los elementos de la papelera no aparecen. No hay acceso automático a iCloud/Drive ni integración con el autorrelleno del sistema.

### Si la contraseña no abre la copia

La versión 1.0.1 comprueba primero los caracteres exactos y después sus representaciones Unicode equivalentes NFC/NFD, para admitir tildes y «ñ» introducidas desde teclados distintos. No elimina espacios ni cambia mayúsculas o signos. También desactiva la autocorrección y las mayúsculas automáticas cuando se muestra la contraseña. Un fallo de soporte criptográfico del navegador tiene un mensaje separado.

Comprueba la versión en Ayuda. Tras una actualización, cierra las ventanas de esta web en Safari y la app instalada, vuelve a abrir y recarga; si la versión anterior todavía aparece, cierra y abre una segunda vez para activar la actualización pendiente. No hace falta borrar la copia local. Usa «Ver» para comprobar los caracteres sin compartirlos. Si sigue fallando, guarda una copia `.qzn` nueva desde el Mac y selecciónala con «Elegir otra copia». Una copia antigua puede pertenecer a otra bóveda o conservar una contraseña anterior.

## Datos que se guardan y datos que se publican

- **Repositorio/GitHub Pages:** solo HTML, CSS, JavaScript, manifiesto, iconos y documentación. No contiene archivos `.qzn`, CSV, bibliotecas OPVault, contraseñas ni datos del usuario.
- **Dispositivo:** copia cifrada original (solo `version`, `rounds`, `salt`, `sealed`) y fecha de importación. La contraseña maestra y los registros descifrados no se persisten.
- **Memoria durante el desbloqueo:** la contraseña se usa para derivar una clave y descifrar; los datos se muestran mientras la sesión está abierta. No se promete borrado físico verificable de todas las copias temporales que puedan hacer el motor JavaScript o el sistema operativo.
- **Portapapeles:** solo se escribe un campo cuando se pulsa Copiar. iOS y otras aplicaciones con acceso al portapapeles pueden tratar ese contenido. No se garantiza limpieza automática del portapapeles en segundo plano.

La app no tiene servidor de datos, cuentas, tokens de GitHub, formularios de subida, analítica, librerías remotas ni favicons externos. La política CSP incluye `connect-src 'none'` y `form-action 'none'`. El service worker solo descarga y almacena una lista explícita de archivos estáticos por GET. Nunca cachea una bóveda importada ni envía su contenido. GitHub recibe la información normal de las visitas/descargas de la web, como la IP, no la bóveda ni su contraseña.

La ausencia de un backend no elimina la necesidad de confiar en el código servido: una modificación maliciosa de la aplicación podría cambiar sus protecciones. Protege la cuenta de GitHub y revisa actualizaciones. Para aislarla de otras webs de tu cuenta `github.io`, se recomienda un dominio/subdominio exclusivo: las carpetas de repositorios del mismo host comparten origen y no son una barrera de seguridad entre aplicaciones. El almacenamiento cifrado reduce exposición, pero no sustituye esa separación de origen.

Conserva la copia original en iCloud/Drive: el almacenamiento web puede borrarse al eliminar datos de Safari o por políticas del sistema. Se recomienda instalar primero y después importar en la app instalada, pues Safari y la instalación pueden manejar almacenamiento distinto.

## Compatibilidad del cifrado

Copia versión 1 de la app macOS: PBKDF2-HMAC-SHA256 (`rounds` del archivo, entre 100 000 y 2 000 000), sal de 16 bytes, clave AES-256-GCM y `sealed` en formato combinado CryptoKit: nonce de 12 bytes, ciphertext y tag de 16 bytes. Web Crypto verifica el tag antes de utilizar el contenido. No se utiliza CSV descifrado como fuente.

## Verificación

Las pruebas locales están fuera de la carpeta que se publica. Comprueban interoperabilidad con copias ficticias creadas por el Store real de la app macOS, equivalencia Unicode en ambas direcciones, rechazo de cambios de espacios/mayúsculas, fallo del soporte criptográfico, clave incorrecta, manipulación del ciphertext, límites, descarte de la papelera y reglas de publicación/red. Se ha comprobado el flujo de importar, desbloquear, mostrar/copiar, bloquear, recargar y rechazar clave incorrecta en el navegador de prueba WebKit. Falta la comprobación en un iPhone físico y una auditoría de seguridad independiente.

## Desarrollo y publicación

Sin dependencias de terceros ni pasos de compilación. Se publica exclusivamente el contenido de `site/` y este README. GitHub Pages: rama `main`, carpeta raíz. El paquete local se genera con una lista explícita de archivos permitidos; no se añade el directorio de la aplicación de Mac ni copias de seguridad.
