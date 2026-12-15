# Instalación privada de NEXO Control

1. Crear dos proyectos independientes en Apps Script con la cuenta propietaria. Llamarlos **NEXO Control** y **NEXO Access API**. Copiar en cada uno únicamente los archivos de su carpeta homónima, incluido el manifiesto visible desde la configuración del proyecto. Mantener ambos sin compartir. No copiar las pruebas.
2. En Control comprobar los servicios avanzados Sheets v4 y Drive v3. Si se usa un proyecto estándar de Google Cloud, habilitar ambas API en el mismo proyecto. El manifiesto solicita el correo de la sesión y drive.file. No se necesita acceso general a Drive.
3. En las propiedades de secuencia de comandos de **Control**, definir solo `NEXO_OWNER_EMAIL` con el correo principal de Google del propietario. Nunca incluirlo en el código. No guardar contraseñas, claves, tokens o archivos de credenciales en Git ni en Sheets.
4. Ejecutar `inicializarControl` desde el editor con esa cuenta y conceder los permisos. En Mi unidad debe aparecer un único libro privado **NEXO Control** con 16 pestañas. Las propiedades `NEXO_CONTROL_SHEET_ID` y `NEXO_CONTROL_ADMIN_ID` vinculan el libro y al administrador. No enviarlas a clientes.
5. Repetir la inicialización y ejecutar `verificarControl`. Revisar que se mantienen los ID, el registro de instalación y cualquier dato existente. Ambas funciones devuelven solo un resumen. La prueba en Google requiere una cuenta del propietario, separada de las pruebas locales.
6. No publicar los proyectos en esta fase. Conservar el acceso exclusivo al propietario. La API de clientes carece de ámbitos sobre Drive y Sheets. Tanto GET como POST devuelven `ok=false` incluso si el transporte devuelve HTTP 200.

## Recuperación

Ante un corte durante la creación, la marca de administrador impide crear un segundo libro por error. Si existe el original, comprobar en Mi unidad que sea privado y que el ID de ADMINISTRADORES coincida con la propiedad de administrador. Recuperar la propiedad del libro con su ID y ejecutar la verificación. Si se confirma que nunca se creó el libro, retirar solo la marca de esa instalación fallida y reintentar. No reinicializar un libro operativo borrando propiedades.

Si cambian encabezados, versión o permisos, detener las escrituras y recuperar la estructura o los permisos originales. Nunca conectar una hoja de un cliente. La solución presupone que solo el titular puede editar el script y el libro.

## Pruebas

Desde la raíz, `node --test scripts/nexo-control/*.test.mjs` ejecuta los scripts reales en Node sin credenciales ni datos de clientes. La simulación de los servicios se limita a las pruebas.

Referencias de Google para [acceso a aplicaciones](https://developers.google.com/apps-script/manifest/web-app-api-executable), [sesiones](https://developers.google.com/apps-script/reference/base/session), [bloqueos](https://developers.google.com/apps-script/reference/lock/lock-service) y [creación de hojas](https://developers.google.com/workspace/sheets/api/reference/rest/v4/spreadsheets/create).
