# Instalación privada de NEXO Control

1. Crear dos proyectos independientes en Apps Script con la cuenta propietaria. Llamarlos **NEXO Control** y **NEXO Access API**. Copiar en cada uno únicamente los archivos de su carpeta homónima, incluido el manifiesto visible desde la configuración del proyecto. Mantener ambos sin compartir. No copiar las pruebas.
2. En Control comprobar los servicios avanzados Sheets v4 y Drive v3. Si se usa un proyecto estándar de Google Cloud, habilitar ambas API en el mismo proyecto. El manifiesto solicita el correo de la sesión y drive.file. No se necesita acceso general a Drive.
3. En las propiedades de secuencia de comandos de **Control**, definir solo `NEXO_OWNER_EMAIL` con el correo principal de Google del propietario. Nunca incluirlo en el código. No guardar contraseñas, claves, tokens o archivos de credenciales en Git ni en Sheets.
4. Ejecutar `inicializarControl` desde el editor con esa cuenta y conceder los permisos. En Mi unidad debe aparecer un único libro privado **NEXO Control** con 16 pestañas. Las propiedades `NEXO_CONTROL_SHEET_ID` y `NEXO_CONTROL_ADMIN_ID` vinculan el libro y al administrador. No enviarlas a clientes.
5. Repetir la inicialización y ejecutar `verificarControl`. Revisar que se mantienen los ID, el registro de instalación y cualquier dato existente. Ambas funciones devuelven solo un resumen. La prueba en Google requiere una cuenta del propietario, separada de las pruebas locales.
6. Para probar el panel, crear una implementación web privada de Control con acceso exclusivo al propietario y ejecución como usuario que accede. No publicar Access API. La API de clientes carece de ámbitos sobre Drive y Sheets. Tanto GET como POST devuelven `ok=false` incluso si el transporte devuelve HTTP 200.

## Recuperación

Ante un corte durante la creación, la marca de administrador impide crear un segundo libro por error. Si existe el original, comprobar en Mi unidad que sea privado y que el ID de ADMINISTRADORES coincida con la propiedad de administrador. Recuperar la propiedad del libro con su ID y ejecutar la verificación. Si se confirma que nunca se creó el libro, retirar solo la marca de esa instalación fallida y reintentar. No reinicializar un libro operativo borrando propiedades.

Si cambian encabezados, versión o permisos, detener las escrituras y recuperar la estructura o los permisos originales. Nunca conectar una hoja de un cliente. La solución presupone que solo el titular puede editar el script y el libro.

## Pruebas

Para la cadena desde empleados, usar Node 24, Python 3.12, Poppler (pdfinfo y pdftotext), reportlab 4.4.10 y openpyxl 3.1.5. Ejecutar desde la raíz

```sh
python3 -m pip install reportlab==4.4.10 openpyxl==3.1.5
node --test scripts/nexo-control/*.test.mjs src/lib/nexo/money.test.ts
```

Los conteos bajo cada rama son históricos. El flujo más reciente añade comprobaciones web, lectura óptica con una imagen sintética, compilación Kotlin y prueba de instalación en Windows. Antes de cambiar instalaciones leer [CURRENT_TASK.md](../CURRENT_TASK.md).

Desde la raíz, `node --test scripts/nexo-control/*.test.mjs` ejecuta los scripts reales en Node sin credenciales ni datos de clientes. La simulación de los servicios se limita a las pruebas.

Referencias de Google para [acceso a aplicaciones](https://developers.google.com/apps-script/manifest/web-app-api-executable), [sesiones](https://developers.google.com/apps-script/reference/base/session), [bloqueos](https://developers.google.com/apps-script/reference/lock/lock-service) y [creación de hojas](https://developers.google.com/workspace/sheets/api/reference/rest/v4/spreadsheets/create).

## Catálogo inicial

Al terminar la primera instalación, el resumen debe indicar 16 tablas, 3 planes, 29 módulos y 87 asignaciones. No se crean clientes, usuarios de prueba ni autorizaciones fiscales.

| Plan | C$ por mes | Usuarios | Cajas contratadas | Dispositivos | Sucursales |
| --- | ---: | ---: | ---: | ---: | ---: |
| Básico | 100 | 1 | 1 | 1 | 1 |
| Comercial | 150 | 2 | 3 | 1 | 1 |
| Profesional | 200 | 3 | 5 | 1 | 2 |

Se adoptan un dispositivo y cero días de prueba por defecto. Son configurables, igual que la sucursal inicial de Básico y Comercial. Los límites de cajas son comerciales. Todavía no hay operación simultánea.

El proyecto privado ofrece `obtenerCatalogoControl()` y `editarPlanControl(planId, revision, campos, modulos)`. Usar los identificadores y revisiones de la lectura. Los importes se expresan en centavos. Cada elemento de modulos contiene `modulo_id`, `revision` de la asignación y `contratado` booleano. Un conflicto exige volver a leer antes de guardar. Estas funciones alimentan el panel privado.

## Funciones privadas de Control

| Función en NEXO Control | Contrato |
| --- | --- |
| `registrarUsuarioControl(campos)` | Recibe nombre y correo, devuelve un ID pendiente de autenticación. Nunca vincula automáticamente una cuenta existente. |
| `listarUsuariosControl()` | Lista los contactos del administrador sin identificadores de proveedor. |
| `registrarNegocioControl(campos)` | Requiere nombre, propietario_id, plan_id, inicio y vencimiento. Admite vendedor_id, referencia_pos y prueba_hasta. Si se omite esta última, aplica los días del plan. null omite la prueba. |
| `obtenerNegocioControl(id)` | Devuelve únicamente las relaciones de ese negocio y los datos básicos de sus miembros. |
| `editarNegocioControl(id, revision, campos)` | Permite nombre, vendedor_id y estado activo o suspendido. |
| `editarSuscripcionControl(idNegocio, revision, campos, modulos)` | Modifica plan, vigencia, prueba, estado, precio o límites. Usar null para volver a heredar precio o límites. Cada módulo admite modulo_id, ajuste y revision. Usar 0 para el primer ajuste y después la revisión actual. |
| `obtenerMatrizControl()` | Devuelve fecha, columnas y filas. Cada celda está en funciones bajo el código del módulo e indica herencia, contratación, disponibilidad y habilitación. |

Los estados de la suscripción son prueba, activa, suspendida y vencida. Los ajustes de módulos son heredar, incluir y excluir. La selección interna de empleados existe en Permissions.gs. Su uso desde POS requiere identidad verificada. No enviar a Access API las respuestas administrativas.

## Abrir el panel

En el proyecto NEXO Control conservar los nombres de todos los archivos .gs y .html. Abrir la implementación privada con la cuenta configurada. En **Negocios** se puede filtrar por nombre, propietario o estado. **Nuevo negocio** permite registrar primero un contacto si hace falta. **Abrir** muestra los usuarios asociados y permite editar el estado sin borrar su historial. **Usuarios** muestra los contactos y enlaces a sus negocios. Una membresía activa no autentica al contacto.

Ante un conflicto de revisión, revisar los valores del formulario, cancelar y pulsar **Actualizar** antes de volver a editar. Para probar una nueva versión modificar la implementación privada sin ampliar su audiencia.

## Configurar las suscripciones

En **Planes** se crean y editan tarifas, días de prueba, cupos y módulos. El código del plan es permanente. En la ficha del negocio, **Editar suscripción** permite fijar fechas, cambiar el plan y reemplazar límites. Deje un valor en blanco para heredar el del plan. Un cero en la mensualidad representa gratuidad.

En **Matriz**, filtrar por negocio o módulo y seleccionar una celda para editarla. También se pueden ajustar varias funciones desde la ficha. Un módulo contratado y pendiente de validación continúa inactivo.

## Vendedores

Registrar primero al contacto en **Usuarios**. En **Vendedores**, elegir el contacto y crear su ficha con una comisión entre 0 y 100 %, con hasta dos decimales. Al crear o editar un negocio se puede elegir un vendedor, sustituirlo o quitar la asignación. La suspensión conserva los vínculos previos y evita asignaciones nuevas.

## Pagos y comisiones

En **Pagos** abrir el historial del negocio y elegir **Registrar pago**. Introducir la referencia, la fecha real y el monto recibido. El vencimiento solo cambia si se elige una fecha posterior en **Renovar hasta**. Revisar el historial antes de reintentar tras un corte. El registro es permanente.

Un vendedor activo con tasa positiva genera una comisión pendiente si el importe redondeado alcanza un centavo. Se usa la tasa al registrar el pago. En la ficha, **Resolver** permite asentar el estado final pagada o anulada. Ninguna acción mueve dinero.

## Expedientes fiscales

En **Fiscal**, abra el negocio y use **Nuevo expediente** para registrar una sucursal y, si existe, número y fecha documentados. El estado inicial es pendiente. Solo se editan pendientes; las resoluciones de rechazo o revocación se anotan de forma definitiva. No se permite marcar un expediente como verificado ni habilitar emisión. En la ficha aparecen los últimos 100 eventos de auditoría administrativa del negocio. No cargue datos reales hasta probar la instalación.

## feature/nexo-control-10-empleados
Actualizar Control incluyendo Employees.gs y las plantillas. En Usuarios elegir Asociar empleado y luego Editar empleado. La revocación es definitiva. Editar contacto afecta todos los negocios. Validación local con node --test scripts/nexo-control/*.test.mjs (42 pruebas). Mantener el despliegue privado.

## feature/nexo-control-10-invitaciones
Copiar Invitations.gs solo en Control. No publicar funciones internas. Falta verificador, entrega de invitaciones y registro de identidades. Las pruebas simulan sujetos ya vinculados. Validación local con node --test scripts/nexo-control/*.test.mjs (44 pruebas). Mantener el despliegue privado.

## feature/nexo-control-11-permisos
Incluir Permissions.gs. La lista explícita sustituye al rol, [] deniega todo. Solicitudes en Negocios sin cambio automático de límites. Validar con identidades de prueba aisladas. Validación local con node --test scripts/nexo-control/*.test.mjs (46 pruebas). Mantener el despliegue privado.

## feature/nexo-control-12-licencias
Licenses.gs requiere LICENSE_KID y LICENSE_RSA_PRIVATE PKCS8 exclusivamente en propiedades privadas de Control. Clientes con clave pública fijada. No activar aún. Pruebas con claves efímeras y servicios simulados. Validación local con node --test scripts/nexo-control/*.test.mjs (47 pruebas). Mantener el despliegue privado.

## feature/nexo-auth-01-providers
Consultar FIREBASE.md. Pruebas de contrato con dobles del SDK, sin tokens reales. Validación local con node --test scripts/nexo-control/*.test.mjs (49 pruebas). Mantener el despliegue privado.

## feature/nexo-pos-01-entitlements
Ensayar staging solo con copia aislada. Antes de migrar respaldar y mapear IDs, validar licencias por usuario y comparar permisos. Conservar instalación original para reversión. Validación local con node --test scripts/nexo-control/*.test.mjs (50 pruebas). Mantener el despliegue privado.

## feature/nexo-fiscal-01-configuracion
Agregar FiscalDemo.gs. Probar en copia aislada. Sin sesión los menús permanecen ocultos. No marcar validado en Sheets. Validación local con node --test scripts/nexo-control/*.test.mjs (51 pruebas). Mantener el despliegue privado.

## feature/nexo-fiscal-02-motor
Usar Node 22 actualizado o 24 con node:sqlite y archivo nuevo de prueba. No abrir la base operativa. Solo modo demo. Tasa y redondeo ilustrativos. Validación local con node --test scripts/nexo-control/*.test.mjs (54 pruebas). Mantener el despliegue privado.

## feature/nexo-fiscal-03-impresion
Instalar reportlab==4.4.10 y poppler-utils para pruebas. print.py recibe JSON con doc y options por stdin. PDF por stdout. Usar solo muestras. Validación local con node --test scripts/nexo-control/*.test.mjs (55 pruebas). Mantener el despliegue privado.

## feature/nexo-fiscal-04-auditoria
Consultar EXPEDIENTE-DGI.md. No usar datos reales ni presentar muestras como facturas autorizadas. Validación local con node --test scripts/nexo-control/*.test.mjs (56 pruebas). Mantener el despliegue privado.

## feature/nexo-google-01-drive
Probar con libro de prueba creado por la app. Si falla la autorización detenerse y revisar ID. No borrar originales. Conservar clave de 32 bytes fuera del respaldo en almacén seguro. La exportación Android heredada aún genera JSON sin cifrar. Validación local con node --test scripts/nexo-control/*.test.mjs (57 pruebas). Mantener el despliegue privado.

## feature/nexo-pos-02-barcodes
En Inventario seleccionar etiquetas y CODE 128. La prueba recorre 1000 identificadores y valida codificación lógica, sin cámara ni impresora. Validación local con node --test scripts/nexo-control/*.test.mjs (58 pruebas). Mantener el despliegue privado.

## feature/nexo-pos-03-caja
Usar cash.mjs en pruebas. Importes enteros en centavos, tasas en millonésimas. No conectar con caja real sin conciliación. Validación local con node --test scripts/nexo-control/*.test.mjs (60 pruebas). Mantener el despliegue privado.

## feature/nexo-pos-04-presentaciones
Aplicar migrateStock solo a base nueva aislada. Verificar rollback por falta de existencias. No migrar el inventario comercial. Validación local con node --test scripts/nexo-control/*.test.mjs (62 pruebas). Mantener el despliegue privado.

## feature/nexo-windows-01-local
Con Node 24 en Windows ejecutar windows/Install-Demo.ps1 desde una copia confiable. Sin privilegios de administrador. No reemplaza versiones existentes. Pendientes firma, interfaz gráfica e impresoras. Validación local con node --test scripts/nexo-control/*.test.mjs (62 pruebas). Mantener el despliegue privado.

## feature/nexo-pos-05-validacion
La ejecución 49733100702 pasó Linux y falló en PowerShell. Revalidar en Windows. Se ejecutaron cinco pruebas específicas locales tras ajustar CI. Validación local con node --test scripts/nexo-control/*.test.mjs (62 pruebas). Mantener el despliegue privado.

## feature/nexo-control-13-equipo
Actualizar Invitations.gs, Permissions.gs y Directory.html. Prueba de panel con DOM simulado y rotación de invitación. Validación local con node --test scripts/nexo-control/*.test.mjs (64 pruebas). Mantener el despliegue privado.

## feature/nexo-pos-06-laboratorio
Los módulos de Node y print.py ahora residen en laboratorio/. El POS no los importa automáticamente. Validación local con node --test scripts/nexo-control/*.test.mjs (64 pruebas). Mantener el despliegue privado.

## feature/nexo-pos-07-invitaciones
Antes de actualizar avisar a los propietarios para reemitir las invitaciones pendientes de seis caracteres. No cambia membresías existentes. Compartir ID desde Unirme como empleado. Códigos nuevos de 48 horas. Revisar permisos vacíos previos. Validación local con node --test scripts/nexo-control/*.test.mjs (66 pruebas). Mantener el despliegue privado.

## feature/nexo-auth-02-pantallas
AccessWelcome recibe un proveedor y exchange de servidor en staging. No conectar a rutas productivas ni simular sesiones. Contratos de SDK con dobles. Validación local con node --test scripts/nexo-control/*.test.mjs (67 pruebas). Mantener el despliegue privado.

## feature/nexo-google-02-transporte
Usar ownerDrive con consentimiento drive.file exclusivo del dueño. No programar cargas en producción. Límite actual de cinco millones de bytes. HTTP simulado en pruebas. Validación local con node --test scripts/nexo-control/*.test.mjs (68 pruebas). Mantener el despliegue privado.

## feature/nexo-google-03-recuperacion
Usar snapshot y restoreSeparate en laboratorio/recovery.mjs. RSA de recuperación de al menos 3072 bits. Guardar clave privada fuera del equipo y sin reutilizar claves de licencias. Nunca sustituir la base operativa. Validación local con node --test scripts/nexo-control/*.test.mjs (69 pruebas). Mantener el despliegue privado.

Para recuperar en otro equipo, autorizar la misma cuenta Google en la misma aplicación y conservar el identificador de la copia. La búsqueda rechaza destinos ambiguos.

## feature/nexo-control-14-renovacion
Inicializar licenseSession y watchLicense solo en laboratorio. Ante rechazo explícito devolver null al renovar. Fallos temporales no amplían la vigencia. SQLite local no evita restauración maliciosa de archivos. Validación local con node --test scripts/nexo-control/*.test.mjs (71 pruebas). Mantener el despliegue privado.

## feature/nexo-pos-08-excel
Instalar openpyxl==3.1.5. Ejecutar python3 laboratorio/excel.py libro.xlsx > productos.tsv y abrir en Inventario o pegar directamente desde Excel. Primera hoja, hasta 400 filas, códigos como texto. No admite CSV entrecomillado complejo. Validación local con node --test scripts/nexo-control/*.test.mjs (73 pruebas). Mantener el despliegue privado.

## feature/nexo-pos-09-atajos
Probar en Venta y Fiados con datos ficticios. F8 abre revisión y nunca confirma el cobro. Solo abrir WhatsApp tras revisar destinatario y texto. Validación local con node --test scripts/nexo-control/*.test.mjs (75 pruebas). Mantener el despliegue privado.

## feature/nexo-pos-10-fidelizacion
Usar loyalty únicamente en laboratorio con tasa aprobada por el negocio. Política de saldo negativo experimental pendiente de aprobación. Validación local con node --test scripts/nexo-control/*.test.mjs (76 pruebas). Mantener el despliegue privado.

## feature/nexo-windows-02-conflictos
Prueba conflicts.test.mjs con dos emisores simulados. No compartir SQLite ni sincronizar copias de archivos. La resolución exige releer el estado y decidir explícitamente con otro UUID. Validación local con node --test scripts/nexo-control/*.test.mjs (77 pruebas). Mantener el despliegue privado.

## feature/nexo-pos-11-etiquetas
En Android elegir Etiquetas y CODE 128. En web elegir papel y marcar CODE 128. Cinco pruebas específicas de identificación y cálculo. Sin impresora física ni cámara real. Validación local con node --test scripts/nexo-control/*.test.mjs (77 pruebas). Mantener el despliegue privado.

## feature/nexo-fiscal-05-borradores
Usar fiscalService con base de configuración y archivo de serie distintos. No variar configuración de una serie iniciada. Pendiente política de versionado sin perder consulta de archivos previos. Validación local con node --test scripts/nexo-control/*.test.mjs (78 pruebas). Mantener el despliegue privado.

## feature/nexo-google-04-respaldo-diario
dailyWorker.start requiere proceso abierto, almacén de claves del host y eventos de conexión. Ejecutar node --test scripts/nexo-control/*.test.mjs src/lib/nexo/money.test.ts para 83 pruebas. CI 49735470468 anterior aprobada en cuatro trabajos. Validación local con node --test scripts/nexo-control/*.test.mjs (79 pruebas). Mantener el despliegue privado.
