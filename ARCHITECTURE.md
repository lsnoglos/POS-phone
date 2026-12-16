# Arquitectura de NEXO POS

- La web conserva TanStack, Better Auth, la identidad de servidor, las consultas por negocio y las migraciones SQL. Los contratos actuales están en `src/lib/nexo/{access,fns,money}.ts` y `migrations/0002_nexo.sql`.
- Android mantiene Kotlin, la base de operaciones SQLite de Store.kt y el flujo de GoogleCloud.kt. La hoja administrativa está separada de los libros de exportación y las copias de cada cliente.
- NEXO Control utiliza un único proyecto Apps Script privado como escritor. Su libro propio contiene metadatos comerciales. Las ventas, el inventario operativo y los documentos originales permanecen fuera de este libro.
- NEXO Access API es un segundo proyecto aislado, sin acceso al libro. Cualquier petición devuelve una denegación hasta implementar verificación de identidad y licencias. No hay autenticación por correo enviado por el cliente.

## Contrato de almacenamiento

[Schema.gs](apps-script/nexo-control/Schema.gs) fija las columnas en orden. Cada registro incluye UUID permanente, revisión e instantes UTC. Los campos con @ apuntan a la clave de otra tabla y ? indica opcionalidad. Los importes están en centavos de córdoba y las tasas en puntos básicos. Los días comerciales usan YYYY-MM-DD en America/Managua.

El propietario de NEXO se identifica por la sesión de Google y la configuración privada. ADMINISTRADORES conserva la referencia de auditoría. USUARIOS representa personas y MEMBRESIAS las vincula con NEGOCIOS. Los vendedores tienen su propia relación y no reciben acceso administrativo. El correo es información de contacto.

La inicialización comprueba la privacidad, estructura, administrador y versión. El bloqueo abarca todo el proyecto Control y no protege ediciones directas de Sheets ni operaciones de otros proyectos. Evitar ediciones manuales y mantener el libro sin compartir. Las cadenas se guardan literalmente y se rechazan fórmulas al leer.

## Integridad y concurrencia

Cada operación pasa por `withControl_`. El escritor privado prepara cambios con `insertControl_` o `reviseControl_` y los entrega a `commitControl_` bajo el mismo bloqueo. Una revisión obsoleta detiene el lote. El ámbito es un UUID de negocio o null para el catálogo global. El lector `businessRecords_` filtra por negocio y proyecta solo los datos de contacto de sus miembros.

Se comprueban tipos, claves únicas, referencias, pertenencia, un propietario activo como miembro y una suscripción por negocio. Los estados y fechas permiten mantener registros vencidos. Los cambios del catálogo y los datos de negocio usan lotes separados. Cada lote se valida primero en memoria y se aplica en una llamada a [spreadsheets.batchUpdate](https://developers.google.com/workspace/sheets/api/reference/rest/v4/spreadsheets/batchUpdate) junto con los eventos de auditoría. Cada evento registra actor, fecha, entidad, operación y nombres de campos, sin valores sensibles.

No se ofrece borrado, edición de pagos o de eventos ni vinculación manual de identidades externas. El historial de la hoja no constituye un archivo fiscal inalterable. El control de revisiones presupone un solo escritor y el volumen inicial de una administración pequeña. Reevaluar la lectura completa al crecer la auditoría.

## Catálogo administrable

La versión 1 del catálogo establece 29 módulos y 87 relaciones explícitas con los tres planes. La inclusión acumulativa se calcula solo al instalar. Los cambios posteriores de un plan son independientes. Un lote incorpora todas las relaciones y la versión de catálogo. Sin esta versión no se usa el libro operativo. Una segunda instalación conserva precios, límites, identificadores y exclusiones.

Los módulos nacen pendientes de validación para el nuevo sistema de licencias. Los ajustes comerciales no modifican su estado técnico. Los clientes existentes conservan su comportamiento durante esta transición.

## Modelo por negocio

El registro de contacto crea un usuario pendiente. No inicia sesión ni vincula proveedores. El alta posterior recibe un UUID de usuario y guarda en un único lote negocio, membresía de propietario y suscripción independiente. Una referencia opcional al POS permite detectar altas duplicadas de una instalación existente.

La proyección administrativa utiliza el día local de Managua con fecha final inclusiva. Una prueba predeterminada nunca se extiende más allá del contrato. Un valor nulo de precio o límite hereda el del plan. Cero es un precio válido. Las funciones pueden heredarse, incluirse o excluirse para cada negocio.

La matriz devuelve una columna por módulo y una fila por negocio. Calcula contratación, disponibilidad técnica y habilitación administrativa. Al superar las plazas marca la necesidad de selección sin suspender empleados. El propietario ocupa una plaza. La proyección no emite licencias ni decide permisos de usuario. NEXO Fiscal permanece bloqueado. El tope de cajas simultáneas es uno mientras esté vigente el contrato y cero si está bloqueado.

## Panel privado

El acceso web de Apps Script pasa por la misma comprobación de cuenta, administrador activo, libro privado y esquema que cada función posterior. Las plantillas locales no incluyen datos del usuario. El cliente solicita un resumen por sesión y los detalles de un solo negocio al abrirlo. Inserta los valores como texto, conserva las revisiones y bloquea envíos repetidos mientras guarda. No persiste la sesión ni los datos en el navegador.

## Edición comercial

Un plan nuevo se registra con todas sus relaciones en un solo lote. Los editores envían las diferencias y las revisiones de los registros afectados. El precio de la interfaz admite coma o punto con hasta dos decimales y llega al servicio en centavos enteros. La matriz mantiene el estado técnico fuera de la edición comercial.

## Vendedores

Un vendedor tiene un único contacto global y puede figurar en varios negocios. Las asignaciones nuevas exigen vendedor activo y contacto sin suspensión. El porcentaje se valida en puntos básicos entre 0 y 10 000. No se crea una membresía ni se amplía el acceso administrativo.

## Cobros y comisiones

Control registra pagos recibidos sin ejecutar transferencias. La referencia es única por negocio. Se verifican las revisiones del negocio, la suscripción y el vendedor. El pago, la prórroga opcional, la comisión positiva y la auditoría se escriben en un lote. Una prórroga debe ampliar la vigencia y nunca levantar una suspensión. La tarifa del vendedor activo queda fijada en cada comisión con redondeo al centavo más cercano y mitades hacia arriba. Una comisión pendiente admite una sola resolución en su negocio.

## Expedientes fiscales administrativos

El panel privado registra sucursal, número y fecha documentados en AUTORIZACIONES_FISCALES; permite corregir solo expedientes pendientes y anotar rechazo o revocación. No permite marcar verificada, no enlaza versiones fiscales ni otorga permisos de emisión. Cada cambio está sujeto a control de propietario, negocio, revisión y auditoría. La consulta muestra los últimos 100 eventos del negocio. La evidencia documental y el procedimiento formal de verificación, el motor fiscal, sus formatos y la aprobación tributaria quedan pendientes.

## feature/nexo-control-10-empleados
Control permite asociar, suspender, reactivar y revocar empleados por negocio con revisión y auditoría. Los contactos sin identidad siguen pendientes.

## feature/nexo-control-10-invitaciones
Invitación interna de 48 horas vinculada a contacto ya autenticado y negocio. El cambio de estado impide reutilización.

## feature/nexo-control-11-permisos
Cupos por propietario, antigüedad y UUID. Selección con suspensión sin borrado. Permisos efectivos por contrato, vigencia, disponibilidad y persona. Fiscal bloqueado.

## feature/nexo-control-12-licencias
Firma privada RSA-SHA256, registro de dispositivos y verificación Web Crypto aislada. Renovación señalada a las 24 h, máximo siete días o fin de contrato. Sin conexión la revocación espera reconexión o expiración.

## feature/nexo-auth-01-providers
Adaptador modular Firebase y verificador de servidor con Admin SDK inyectado. Sin credenciales ni conexión pública.

## feature/nexo-pos-01-entitlements
Servicio aislado valida firma por operación y deriva menú y ámbito desde licencia. Renovación explícita al conectar. Sin activar en producción.

## feature/nexo-fiscal-01-configuracion
Control proyecta expediente por negocio y sucursal, sin autorización de emisión. Formularios web y Android desconectados hasta recibir sesión verificada.

## feature/nexo-fiscal-02-motor
SQLite aislado por serie y estación. BEGIN IMMEDIATE, clave de reintento, originales protegidos por triggers y reversión total. Precios en centavos, cantidades en milésimas y tasa explícita en puntos básicos.

## feature/nexo-fiscal-03-impresion
Renderizador PDF de laboratorio con ReportLab, 58 y 80 mm, carta y simulación preimpresa sobre carta. Leyenda en cada página.

## feature/nexo-fiscal-04-auditoria
Reportes y exportación JSON, eventos de emisión y solicitud de reimpresión en SQLite. Expediente DGI preliminar.

## feature/nexo-google-01-drive
Android solicita drive.file en exportación y prioriza ID guardado. Laboratorio Node crea instantáneas diarias AES-256-GCM por negocio. Transporte de Drive inyectado.

## feature/nexo-pos-02-barcodes
Etiquetas CODE 128 internas sobre UUID en web. El lector resuelve dentro del negocio y conserva códigos de fábrica y selección por lote.

## feature/nexo-pos-03-caja
Cálculo aislado de efectivo simultáneo NIO y USD, tarjeta, transferencia, crédito y vuelto con tasas de compra y venta por operación. Arqueo por denominación.

## feature/nexo-pos-04-presentaciones
Inventario SQLite de laboratorio con alias por negocio, cantidades en milésimas, equivalencias, combos y reservas idempotentes. Se conservan promociones, lotes y variantes existentes en web.

## feature/nexo-windows-01-local
Consola Windows de laboratorio con instalador PowerShell por usuario, SQLite local y lectura de NX-DEMO. Sin red ni operaciones reales. Verificación local del módulo en Linux.

## feature/nexo-pos-05-validacion
CI incluye validación web, Android, Windows y decodificación óptica. Corregida selección de Node en PowerShell tras detectar varios ejecutables en el runner.

## feature/nexo-control-13-equipo
Reenvío privado de invitaciones ligado a revisión, filtro global de contactos y solicitud de ampliación también en Básico. Windows validado tras corrección.

## feature/nexo-pos-06-laboratorio
Laboratorio Node independiente en laboratorio/ fuera del paquete web. Actualizados importaciones de pruebas e instalador. Se conserva checkJs estricto para la web.

## feature/nexo-pos-07-invitaciones
Invitaciones POS web con identidad de sesión preexistente, token aleatorio de 160 bits y digest ligado al ID. Solo propietario asigna permisos o invita. Lista vacía deniega permisos.

## feature/nexo-auth-02-pantallas
Pantallas web desacopladas de acceso, activación y recuperación. Google anterior sigue predeterminado. Opciones de administración de equipo solo para dueño.

## feature/nexo-google-02-transporte
Transporte de Drive para copias cifradas de laboratorio con autorización separada, seis carpetas, IDs persistentes, reintentos sin sustitución y comprobación SHA-256.

## feature/nexo-google-03-recuperacion
Copia consistente mediante API de respaldo SQLite, recuperación de clave con RSA-OAEP independiente, validación de negocio, integridad y secuencia antes de restaurar en archivo nuevo.

## feature/nexo-control-14-renovacion
Sesión SQLite por identidad, renovación automática y al reconectar. Revisión contra escrituras obsoletas tras revocar. Acceso histórico del dueño separado de operaciones.

## feature/nexo-pos-08-excel
Importación web desde portapapeles de Excel, TSV y CSV simple. Conversor XLSX local sin evaluación de fórmulas. Prueba con libro real, sin escritura en servidor real.

## feature/nexo-pos-09-atajos
Atajos F2, F4 y F8, lectura con Enter y recordatorios de fiado revisables sin envío automático. Consulta de estado separada por negocio.

## feature/nexo-pos-10-fidelizacion
Libro de puntos SQLite por cliente y negocio con tasa histórica, canjes y reversión idempotente. Cancelar una venta ya canjeada permite saldo negativo y bloquea nuevos canjes.

## feature/nexo-windows-02-conflictos
Simulación local de recepción de operaciones versionadas. Un UUID por negocio y comando, transacción de lote, resultado persistido y conflictos visibles. No existe servicio de red ni habilitación multicaja.

## feature/nexo-pos-11-etiquetas
Android genera y reconoce CODE 128 con UUID compatible con web. Web ofrece etiquetas de 58 y 80 mm o carta, con nombre y precio opcionales.

## feature/nexo-fiscal-05-borradores
Borradores fiscales versionados en SQLite de laboratorio, autorización separada por operación y emisor derivado de identidad. Emisión real denegada. Sin red.

## feature/nexo-google-04-respaldo-diario
Programador de laboratorio con primer respaldo del día por fecha de Managua, reintentos al reconectar e historial SQLite con ID de clave por día. Se probaron 79 casos de Control y laboratorio más cuatro de money.test.ts.

## Límites de integración de la cadena acumulativa

Las notas anteriores describen hitos sucesivos. La ubicación vigente de los prototipos Node es laboratorio/. La aplicación web conserva su servidor de sesiones y sus tablas. El código de invitación local queda vinculado criptográficamente al ID de la cuenta de ese servidor. Control mantiene sus propios IDs y Access no expone ningún canje. El servidor que integre las dos identidades debe conservar un vínculo probado de ambas, la revisión, el actor y el origen. Las autorizaciones de Drive se otorgan por separado.

En el laboratorio, la clave de recuperación del dueño y la clave de firma de licencias tienen usos distintos. El reloj SQLite y el último instante emitido ayudan a rechazar retrocesos mientras se conserve la base. No detectan por sí solos sustitución del archivo completo. La revocación sin conexión puede tardar hasta el vencimiento firmado. Ningún cálculo local demuestra por sí mismo la integridad del dispositivo.

El ensayo de sincronización procesa comandos por negocio, UUID y versiones de cada producto. Un conflicto no cambia existencias. La revisión humana o una regla aprobada debe originar otro comando sobre versiones actuales. Faltan un registro de salida ligado a cada transacción, transporte autenticado, servidor transaccional, reconciliación y ensayos de cortes. No replicar archivos completos.

## Medidas
La migración 0010 conserva cantidades y cambia su escala a NUMERIC(15,3). La frontera de cálculo usa milésimas y centavos con mitades hacia arriba por línea. Ninguna unidad de peso se convierte automáticamente en volumen. El precio de cada presentación se expresa en centavos. La configuración nula conserva venta de una unidad.

La migración 0011 conserva precisión y 0010 conserva factor por línea de venta. El servidor bloquea existencias por producto en orden de ID, acumula el consumo de piezas y presentaciones antes de escribir el saldo final y registra cada movimiento dentro de la misma transacción. La devolución usa las proporciones acumuladas de centavos para no perder el residuo. La lectura de códigos de presentación precede a la resolución habitual y rechaza ambigüedad.

Android SQLite v6 guarda enteros en milésimas. En los respaldos, las cantidades se expresan en unidades decimales y la configuración viaja en Configuracion. El lector continuo y la venta usan la misma función chooseMeasure. La sesión de Control, el menú fiscal condicionado y el servidor comercial heredado siguen separados. La prueba en Chrome carga solo el diálogo de cantidad con catálogo ficticio. Ver [límites de integración](docs/MEDIDAS.md).

## Android nativo · SQLite v9 y respaldo v4

line_units congela unidad, factor y paso de cada línea. refunds conserva motivo, operador y porciones de importe y costo. La diferencia entre acumulados redondeados evita perder centavos al devolver por partes. holds y hold_items retienen la mercancía a precio histórico. El saldo anterior se compara dentro de la transacción. mixed guarda efectivo por moneda, tasas, cambio USD y medios bancarios. El equivalente contable se separa del conteo físico. Las recetas, los atributos de variante y el desglose del cierre viajan en Configuracion. La exportación legada depende de la cuenta de Google. No confundirla con el laboratorio de recuperación cifrada.
