# NEXO POS · Plan maestro

El POS sigue operativo durante la transición. Cada avance parte de la última rama compatible y se publica por separado. La cadena de integración está en [IMPLEMENTATION_STATUS.md](IMPLEMENTATION_STATUS.md).

| Orden | Entrega y criterio de salida |
| --- | --- |
| 1 | NEXO Control privado y NEXO Access API separado. Libro de 16 tablas, validación de relaciones, aislamiento, auditoría y catálogo inicial modificable. Implementado en el repositorio. Pendiente validar en Google. |
| 2 | Panel privado de negocios, propietarios, usuarios, planes, matriz de módulos, límites, pruebas, pagos, renovaciones, vendedores, comisiones y estados de autorización fiscal. |
| 3 | Gestión de empleados, invitaciones, roles y permisos por negocio. El propietario ocupa una plaza y elige a quién conservar al reducir cupos. Suspensión y vencimiento conservan historial y exportación para el propietario autenticado. |
| 4 | Verificar identidad con tokens auténticos. Licencias firmadas por identidad, negocio, dispositivo y versión. Renovar cada 24 h, sin conexión hasta 7 días o el vencimiento, lo que suceda antes. Verificar permisos en interfaz, servicios y motores. |
| 5 | NEXO Fiscal en el menú superior de tres puntos, solo con módulo y permiso. Separar configuración, emisión, reportes y anulaciones. Contrastar la Disposición Técnica 09-2007 y requisitos vigentes con la DGI. |
| 6 | Documentos fiscales separados de comprobantes internos, formatos 58/80 mm, carta y preimpresos, PDF, numeración transaccional, originales inalterables, anulaciones, devoluciones, notas vinculadas, contingencia, reportes, manuales, muestras y expediente. Demostración con «MUESTRA SIN VALIDEZ FISCAL». Bloquear emisión real hasta comprobar autorización, configuración, formato y versión. |
| 7 | Drive propio del negocio con drive.file independiente del inicio de sesión, copias diarias cifradas por dispositivo, integridad y restauración. Mantener SQLite en Android y a futuro en Windows. |
| 8 | Proveedores intercambiables, vinculación segura de Google y correo con contraseña, Firebase Authentication, activación, recuperación y gestión de cuentas. |
| 9 | Mejoras comerciales después de verificar las fases anteriores. |

## Cartera de mejoras

- CODE 128 automático, lectores USB y Bluetooth, escaneo con cámara e impresoras térmicas.
- Caja en córdobas y dólares, pagos mixtos multimoneda y arqueo por denominaciones.
- Cantidades fraccionarias, equivalencias de unidades y presentaciones, importación desde Excel, apartados, combos y fidelización.
- Instalador de Windows, firma estable de APK, sincronización transaccional entre Windows y Android y actualizaciones sin pérdida de datos.

Antes de implementar, contrastar el inventario existente en cada plataforma. El contrato comercial nunca activa por sí solo múltiples cajas simultáneas ni prestaciones pendientes.

## Avances posteriores a expedientes

El registro de expedientes y la auditoría se conservan desde ee58243. Esta cadena incluye entregas parciales. [Continuidad](CURRENT_TASK.md) distingue código conectado, pruebas aisladas y dependencias. La salida comercial exige autorización efectiva en cada servicio de los dos clientes, ensayos en instalaciones migradas, respaldo recuperable, custodia de claves y aprobación fiscal cuando corresponda.

- feature/nexo-control-10-empleados — Control permite asociar, suspender, reactivar y revocar empleados por negocio con revisión y auditoría. Los contactos sin identidad siguen pendientes.

- feature/nexo-control-10-invitaciones — Invitación interna de 48 horas vinculada a contacto ya autenticado y negocio. El cambio de estado impide reutilización.

- feature/nexo-control-11-permisos — Cupos por propietario, antigüedad y UUID. Selección con suspensión sin borrado. Permisos efectivos por contrato, vigencia, disponibilidad y persona. Fiscal bloqueado.

- feature/nexo-control-12-licencias — Firma privada RSA-SHA256, registro de dispositivos y verificación Web Crypto aislada. Renovación señalada a las 24 h, máximo siete días o fin de contrato. Sin conexión la revocación espera reconexión o expiración.

- feature/nexo-auth-01-providers — Adaptador modular Firebase y verificador de servidor con Admin SDK inyectado. Sin credenciales ni conexión pública.

- feature/nexo-pos-01-entitlements — Servicio aislado valida firma por operación y deriva menú y ámbito desde licencia. Renovación explícita al conectar. Sin activar en producción.

- feature/nexo-fiscal-01-configuracion — Control proyecta expediente por negocio y sucursal, sin autorización de emisión. Formularios web y Android desconectados hasta recibir sesión verificada.

- feature/nexo-fiscal-02-motor — SQLite aislado por serie y estación. BEGIN IMMEDIATE, clave de reintento, originales protegidos por triggers y reversión total. Precios en centavos, cantidades en milésimas y tasa explícita en puntos básicos.

- feature/nexo-fiscal-03-impresion — Renderizador PDF de laboratorio con ReportLab, 58 y 80 mm, carta y simulación preimpresa sobre carta. Leyenda en cada página.

- feature/nexo-fiscal-04-auditoria — Reportes y exportación JSON, eventos de emisión y solicitud de reimpresión en SQLite. Expediente DGI preliminar.

- feature/nexo-google-01-drive — Android solicita drive.file en exportación y prioriza ID guardado. Laboratorio Node crea instantáneas diarias AES-256-GCM por negocio. Transporte de Drive inyectado.

- feature/nexo-pos-02-barcodes — Etiquetas CODE 128 internas sobre UUID en web. El lector resuelve dentro del negocio y conserva códigos de fábrica y selección por lote.

- feature/nexo-pos-03-caja — Cálculo aislado de efectivo simultáneo NIO y USD, tarjeta, transferencia, crédito y vuelto con tasas de compra y venta por operación. Arqueo por denominación.

- feature/nexo-pos-04-presentaciones — Inventario SQLite de laboratorio con alias por negocio, cantidades en milésimas, equivalencias, combos y reservas idempotentes. Se conservan promociones, lotes y variantes existentes en web.

- feature/nexo-windows-01-local — Consola Windows de laboratorio con instalador PowerShell por usuario, SQLite local y lectura de NX-DEMO. Sin red ni operaciones reales. Verificación local del módulo en Linux.

- feature/nexo-pos-05-validacion — CI incluye validación web, Android, Windows y decodificación óptica. Corregida selección de Node en PowerShell tras detectar varios ejecutables en el runner.

- feature/nexo-control-13-equipo — Reenvío privado de invitaciones ligado a revisión, filtro global de contactos y solicitud de ampliación también en Básico. Windows validado tras corrección.

- feature/nexo-pos-06-laboratorio — Laboratorio Node independiente en laboratorio/ fuera del paquete web. Actualizados importaciones de pruebas e instalador. Se conserva checkJs estricto para la web.

- feature/nexo-pos-07-invitaciones — Invitaciones POS web con identidad de sesión preexistente, token aleatorio de 160 bits y digest ligado al ID. Solo propietario asigna permisos o invita. Lista vacía deniega permisos.

- feature/nexo-auth-02-pantallas — Pantallas web desacopladas de acceso, activación y recuperación. Google anterior sigue predeterminado. Opciones de administración de equipo solo para dueño.

- feature/nexo-google-02-transporte — Transporte de Drive para copias cifradas de laboratorio con autorización separada, seis carpetas, IDs persistentes, reintentos sin sustitución y comprobación SHA-256.

- feature/nexo-google-03-recuperacion — Copia consistente mediante API de respaldo SQLite, recuperación de clave con RSA-OAEP independiente, validación de negocio, integridad y secuencia antes de restaurar en archivo nuevo.

- feature/nexo-control-14-renovacion — Sesión SQLite por identidad, renovación automática y al reconectar. Revisión contra escrituras obsoletas tras revocar. Acceso histórico del dueño separado de operaciones.

- feature/nexo-pos-08-excel — Importación web desde portapapeles de Excel, TSV y CSV simple. Conversor XLSX local sin evaluación de fórmulas. Prueba con libro real, sin escritura en servidor real.

- feature/nexo-pos-09-atajos — Atajos F2, F4 y F8, lectura con Enter y recordatorios de fiado revisables sin envío automático. Consulta de estado separada por negocio.

- feature/nexo-pos-10-fidelizacion — Libro de puntos SQLite por cliente y negocio con tasa histórica, canjes y reversión idempotente. Cancelar una venta ya canjeada permite saldo negativo y bloquea nuevos canjes.

- feature/nexo-windows-02-conflictos — Simulación local de recepción de operaciones versionadas. Un UUID por negocio y comando, transacción de lote, resultado persistido y conflictos visibles. No existe servicio de red ni habilitación multicaja.

- feature/nexo-pos-11-etiquetas — Android genera y reconoce CODE 128 con UUID compatible con web. Web ofrece etiquetas de 58 y 80 mm o carta, con nombre y precio opcionales.

- feature/nexo-fiscal-05-borradores — Borradores fiscales versionados en SQLite de laboratorio, autorización separada por operación y emisor derivado de identidad. Emisión real denegada. Sin red.

- feature/nexo-google-04-respaldo-diario — Programador de laboratorio con primer respaldo del día por fecha de Managua, reintentos al reconectar e historial SQLite con ID de clave por día. Se probaron 79 casos de Control y laboratorio más cuatro de money.test.ts.

## Medidas y experiencia comercial
Medidas en los tres planes. Conservar ventas enteras existentes. Priorizar integración transaccional, luego ergonomía y validación de clientes. No habilitar emisión fiscal real ni múltiples cajas.

## Corte de medidas y experiencia de venta · 16 de diciembre de 2026

Rama feature/nexo-pos-21-escaneo-y-precision. Código validado en [43c235138](https://github.com/lsnoglos/POS-phone/commit/43c2351389c794dee78ad50d838dd8bc4d463476), 19 commits desde 1fb10102. [Actions 49874731757](https://github.com/lsnoglos/POS-phone/actions/runs/49874731757) completó cuatro trabajos. Pasaron las 87 pruebas Node, la comprobación web, PGlite, tres formatos de PDF, Chrome, Android con pruebas JVM y el laboratorio Windows. [Instalación, alcance y pruebas](docs/MEDIDAS.md). La siguiente tarea es verificar migración y restauración Android con datos ficticios y conectar reservas al descuento transaccional. No desplegado en producción.

Mantener la venta por medida disponible sin condición adicional de plan. Completar devoluciones nativas, reservas, apartados y combos por sucursal antes de conectar el flujo fiscal de demostración. Conservar el bloqueo de emisión fiscal y multicaja. Ver [investigación](docs/UI_UX_RESEARCH.md) y [sistema de diseño](docs/DESIGN_SYSTEM.md).

## Validación comercial nativa

[Guía de instalación y recorrido de fases 22 a 30](docs/ANDROID_COMERCIAL.md). Antes de distribución verificar OAuth y firma estable de prueba, actualización sobre copia histórica, permisos de operador, Drive aislado y caja física. Continúa pendiente la paridad web de los flujos nuevos, la asignación automática de lotes y el canje de puntos. No activar facturación real ni multicaja.
