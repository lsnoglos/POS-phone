# Estado de implementación

| Rama | Depende de | Entrega | Validación local |
| --- | --- | --- | --- |
| `feature/nexo-control-01-base` | `main` en `e7d2e47` | Dos proyectos privados, esquema de 16 tablas, inicialización, verificación y registro de instalación | 7 pruebas de arranque, privacidad, concurrencia y denegación |
| `feature/nexo-control-02-integridad` | `feature/nexo-control-01-base` en `35dc701` | Validaciones de esquema y relaciones, aislamiento, revisiones y escritura por lote auditada | 13 pruebas acumuladas. Incluyen cruces de negocio, fallo de lote y conflicto de revisión |
| `feature/nexo-control-03-planes` | `feature/nexo-control-02-integridad` en `abf5c09` | Tres planes, 29 módulos, 87 asignaciones, configuración global y comprobación de la versión | 18 pruebas acumuladas. Incluyen tarifas, límites, exclusiones, reintentos y conservación de ajustes |
| `feature/nexo-control-04-negocios` | `feature/nexo-control-03-planes` en `e81fec1` | Contactos pendientes, alta vinculada, ajustes por negocio, estados y datos de la matriz | 24 pruebas acumuladas. Incluyen cupos, fechas, herencia, suspensión y conservación de historial |
| `feature/nexo-control-05-panel` | `feature/nexo-control-04-negocios` en `1770704` | Panel privado de negocios y contactos, filtros, alta y edición | 27 pruebas acumuladas. Acceso, registro, suspensión y conflictos |
| `feature/nexo-control-06-matriz` | `feature/nexo-control-05-panel` en `2b6664c` | Planes personalizados, suscripciones y matriz de contratación | 30 pruebas acumuladas. Altas y ajustes, tarifas cero, herencia, fiscal bloqueado |
| `feature/nexo-control-07-vendedores` | `feature/nexo-control-06-matriz` en `bf4b9bd` | Vendedores, porcentajes y asignación a negocios | 32 pruebas acumuladas. Sin privilegios adicionales, tasas y suspensión |
| `feature/nexo-control-08-pagos` | `feature/nexo-control-07-vendedores` en `f244f53` | Pagos y renovaciones con comisiones históricas y resolución | 37 pruebas acumuladas. Reintento, rollback, redondeo, tasas, suspensión y aislamiento |
| `chore/nexo-control-ci` | `feature/nexo-control-08-pagos` en `86a47a0` | Workflow dedicado a las pruebas de Control | Primera ejecución CI exitosa |
| `feature/nexo-control-09-expedientes-continuacion` | `chore/nexo-control-ci` en `f628cce` | Registro administrativo fiscal pendiente, resoluciones y auditoría por negocio | 40 pruebas acumuladas reproducidas al iniciar esta cadena |

Las ramas son acumulativas. Revisar el diferencial de cada rama contra su padre, integrar en orden o revisar la última completa. No fusionar automáticamente. Hasta la fase 09 no se cambiaron los clientes. Las ramas siguientes sí contienen cambios web y Android.

Las pruebas de Node ejecutan los archivos .gs con sustitutos locales de los servicios de Google y prueban la lógica cliente en un DOM simulado. No cubren la presentación visual. Quedan pendientes la prueba en una cuenta privada real, el despliegue y la integración con los clientes. Ver [CURRENT_TASK.md](CURRENT_TASK.md).

**feature/nexo-control-10-empleados** desde feature/nexo-control-09-expedientes-continuacion (ee582433). Control permite asociar, suspender, reactivar y revocar empleados por negocio con revisión y auditoría. Los contactos sin identidad siguen pendientes. Node local con servicios simulados, 42 pruebas aprobadas. Pendiente validación real.

**feature/nexo-control-10-invitaciones** desde feature/nexo-control-10-empleados (d610a563). Invitación interna de 48 horas vinculada a contacto ya autenticado y negocio. El cambio de estado impide reutilización. Node local con servicios simulados, 44 pruebas aprobadas. Pendiente validación real.

**feature/nexo-control-11-permisos** desde feature/nexo-control-10-invitaciones (f18fc58b). Cupos por propietario, antigüedad y UUID. Selección con suspensión sin borrado. Permisos efectivos por contrato, vigencia, disponibilidad y persona. Fiscal bloqueado. Node local con servicios simulados, 46 pruebas aprobadas. Pendiente validación real.

**feature/nexo-control-12-licencias** desde feature/nexo-control-11-permisos (4733d834). Firma privada RSA-SHA256, registro de dispositivos y verificación Web Crypto aislada. Renovación señalada a las 24 h, máximo siete días o fin de contrato. Sin conexión la revocación espera reconexión o expiración. Node local con servicios simulados, 47 pruebas aprobadas. Pendiente validación real.

**feature/nexo-auth-01-providers** desde feature/nexo-control-12-licencias (bd3d180f). Adaptador modular Firebase y verificador de servidor con Admin SDK inyectado. Sin credenciales ni conexión pública. Node local con servicios simulados, 49 pruebas aprobadas. Pendiente validación real.

**feature/nexo-pos-01-entitlements** desde feature/nexo-auth-01-providers (48be84bd). Servicio aislado valida firma por operación y deriva menú y ámbito desde licencia. Renovación explícita al conectar. Sin activar en producción. Node local con servicios simulados, 50 pruebas aprobadas. Pendiente validación real.

**feature/nexo-fiscal-01-configuracion** desde feature/nexo-pos-01-entitlements (4aef1d92). Control proyecta expediente por negocio y sucursal, sin autorización de emisión. Formularios web y Android desconectados hasta recibir sesión verificada. Node local con servicios simulados, 51 pruebas aprobadas. Pendiente validación real.

**feature/nexo-fiscal-02-motor** desde feature/nexo-fiscal-01-configuracion (66491e83). SQLite aislado por serie y estación. BEGIN IMMEDIATE, clave de reintento, originales protegidos por triggers y reversión total. Precios en centavos, cantidades en milésimas y tasa explícita en puntos básicos. Node local con servicios simulados, 54 pruebas aprobadas. Pendiente validación real.

**feature/nexo-fiscal-03-impresion** desde feature/nexo-fiscal-02-motor (c668474a). Renderizador PDF de laboratorio con ReportLab, 58 y 80 mm, carta y simulación preimpresa sobre carta. Leyenda en cada página. Node local con servicios simulados, 55 pruebas aprobadas. Pendiente validación real.

**feature/nexo-fiscal-04-auditoria** desde feature/nexo-fiscal-03-impresion (94b23baf). Reportes y exportación JSON, eventos de emisión y solicitud de reimpresión en SQLite. Expediente DGI preliminar. Node local con servicios simulados, 56 pruebas aprobadas. Pendiente validación real.

**feature/nexo-google-01-drive** desde feature/nexo-fiscal-04-auditoria (40dd276b). Android solicita drive.file en exportación y prioriza ID guardado. Laboratorio Node crea instantáneas diarias AES-256-GCM por negocio. Transporte de Drive inyectado. Node local con servicios simulados, 57 pruebas aprobadas. Pendiente validación real.

**feature/nexo-pos-02-barcodes** desde feature/nexo-google-01-drive (b8437567). Etiquetas CODE 128 internas sobre UUID en web. El lector resuelve dentro del negocio y conserva códigos de fábrica y selección por lote. Node local con servicios simulados, 58 pruebas aprobadas. Pendiente validación real.

**feature/nexo-pos-03-caja** desde feature/nexo-pos-02-barcodes (7dcf87a7). Cálculo aislado de efectivo simultáneo NIO y USD, tarjeta, transferencia, crédito y vuelto con tasas de compra y venta por operación. Arqueo por denominación. Node local con servicios simulados, 60 pruebas aprobadas. Pendiente validación real.

**feature/nexo-pos-04-presentaciones** desde feature/nexo-pos-03-caja (f866caf5). Inventario SQLite de laboratorio con alias por negocio, cantidades en milésimas, equivalencias, combos y reservas idempotentes. Se conservan promociones, lotes y variantes existentes en web. Node local con servicios simulados, 62 pruebas aprobadas. Pendiente validación real.

**feature/nexo-windows-01-local** desde feature/nexo-pos-04-presentaciones (2f63d257). Consola Windows de laboratorio con instalador PowerShell por usuario, SQLite local y lectura de NX-DEMO. Sin red ni operaciones reales. Verificación local del módulo en Linux. Node local con servicios simulados, 62 pruebas aprobadas. Pendiente validación real.

**feature/nexo-pos-05-validacion** desde feature/nexo-windows-01-local (5be55958). CI incluye validación web, Android, Windows y decodificación óptica. Corregida selección de Node en PowerShell tras detectar varios ejecutables en el runner. Node local con servicios simulados, 62 pruebas aprobadas. Pendiente validación real.

**feature/nexo-control-13-equipo** desde feature/nexo-pos-05-validacion (c65b9e7f). Reenvío privado de invitaciones ligado a revisión, filtro global de contactos y solicitud de ampliación también en Básico. Windows validado tras corrección. Node local con servicios simulados, 64 pruebas aprobadas. Pendiente validación real.

**feature/nexo-pos-06-laboratorio** desde feature/nexo-control-13-equipo (95fe8cf0). Laboratorio Node independiente en laboratorio/ fuera del paquete web. Actualizados importaciones de pruebas e instalador. Se conserva checkJs estricto para la web. Node local con servicios simulados, 64 pruebas aprobadas. Pendiente validación real.

**feature/nexo-pos-07-invitaciones** desde feature/nexo-pos-06-laboratorio (8b508278). Invitaciones POS web con identidad de sesión preexistente, token aleatorio de 160 bits y digest ligado al ID. Solo propietario asigna permisos o invita. Lista vacía deniega permisos. Node local con servicios simulados, 66 pruebas aprobadas. Pendiente validación real.

**feature/nexo-auth-02-pantallas** desde feature/nexo-pos-07-invitaciones (837e0626). Pantallas web desacopladas de acceso, activación y recuperación. Google anterior sigue predeterminado. Opciones de administración de equipo solo para dueño. Node local con servicios simulados, 67 pruebas aprobadas. Pendiente validación real.

**feature/nexo-google-02-transporte** desde feature/nexo-auth-02-pantallas (6a6592c8). Transporte de Drive para copias cifradas de laboratorio con autorización separada, seis carpetas, IDs persistentes, reintentos sin sustitución y comprobación SHA-256. Node local con servicios simulados, 68 pruebas aprobadas. Pendiente validación real.

**feature/nexo-google-03-recuperacion** desde feature/nexo-google-02-transporte (0ae5715c). Copia consistente mediante API de respaldo SQLite, recuperación de clave con RSA-OAEP independiente, validación de negocio, integridad y secuencia antes de restaurar en archivo nuevo. Node local con servicios simulados, 69 pruebas aprobadas. Pendiente validación real.

Recuperación adicional sobre fdedd90e. Se reconstruye el índice de Drive por nombre y carpeta ante pérdida de la caché. Dos pruebas específicas de respaldo aprobadas con HTTP simulado.

**feature/nexo-control-14-renovacion** desde feature/nexo-google-03-recuperacion (f52b3966). Sesión SQLite por identidad, renovación automática y al reconectar. Revisión contra escrituras obsoletas tras revocar. Acceso histórico del dueño separado de operaciones. Node local con servicios simulados, 71 pruebas aprobadas. Pendiente validación real.

**feature/nexo-pos-08-excel** desde feature/nexo-control-14-renovacion (e80dfb51). Importación web desde portapapeles de Excel, TSV y CSV simple. Conversor XLSX local sin evaluación de fórmulas. Prueba con libro real, sin escritura en servidor real. Node local con servicios simulados, 73 pruebas aprobadas. Pendiente validación real.

**feature/nexo-pos-09-atajos** desde feature/nexo-pos-08-excel (071a6462). Atajos F2, F4 y F8, lectura con Enter y recordatorios de fiado revisables sin envío automático. Consulta de estado separada por negocio. Node local con servicios simulados, 75 pruebas aprobadas. Pendiente validación real.

**feature/nexo-pos-10-fidelizacion** desde feature/nexo-pos-09-atajos (0d678bd2). Libro de puntos SQLite por cliente y negocio con tasa histórica, canjes y reversión idempotente. Cancelar una venta ya canjeada permite saldo negativo y bloquea nuevos canjes. Node local con servicios simulados, 76 pruebas aprobadas. Pendiente validación real.

**feature/nexo-windows-02-conflictos** desde feature/nexo-pos-10-fidelizacion (6bf2f69e). Simulación local de recepción de operaciones versionadas. Un UUID por negocio y comando, transacción de lote, resultado persistido y conflictos visibles. No existe servicio de red ni habilitación multicaja. Node local con servicios simulados, 77 pruebas aprobadas. Pendiente validación real.

**feature/nexo-pos-11-etiquetas** desde feature/nexo-windows-02-conflictos (c91ae97b). Android genera y reconoce CODE 128 con UUID compatible con web. Web ofrece etiquetas de 58 y 80 mm o carta, con nombre y precio opcionales. Node local con servicios simulados, 77 pruebas aprobadas. Pendiente validación real.

**feature/nexo-fiscal-05-borradores** desde feature/nexo-pos-11-etiquetas (19ae3f79). Borradores fiscales versionados en SQLite de laboratorio, autorización separada por operación y emisor derivado de identidad. Emisión real denegada. Sin red. Node local con servicios simulados, 78 pruebas aprobadas. Pendiente validación real.

**feature/nexo-google-04-respaldo-diario** desde feature/nexo-fiscal-05-borradores (22ed8b99). Programador de laboratorio con primer respaldo del día por fecha de Managua, reintentos al reconectar e historial SQLite con ID de clave por día. Se probaron 79 casos de Control y laboratorio más cuatro de money.test.ts. Node local con servicios simulados, 79 pruebas aprobadas. Pendiente validación real.

## Cadena de commits verificada

Los vínculos apuntan a la entrega funcional, sin contar documentos posteriores. El origen es la rama de la fila anterior. La primera procede de feature/nexo-control-09-expedientes-continuacion. La entrega de recuperación incluye fdedd90e y su corrección f52b3966.

| Rama | Commit funcional | Origen |
| --- | --- | --- |
| feature/nexo-control-10-empleados | [d610a563c4](https://github.com/lsnoglos/POS-phone/commit/d610a563c4788505c44090da7e57c12a01aacd46) | ee582433d1 |
| feature/nexo-control-10-invitaciones | [f18fc58b93](https://github.com/lsnoglos/POS-phone/commit/f18fc58b934749b07235dbd8527ef1edb4eebf1e) | d610a563c4 |
| feature/nexo-control-11-permisos | [4733d83450](https://github.com/lsnoglos/POS-phone/commit/4733d83450c2679a2458788e41c537c0f7bf20ec) | f18fc58b93 |
| feature/nexo-control-12-licencias | [bd3d180f17](https://github.com/lsnoglos/POS-phone/commit/bd3d180f17aa1c564dd5525502d88b4ff39b7182) | 4733d83450 |
| feature/nexo-auth-01-providers | [48be84bd85](https://github.com/lsnoglos/POS-phone/commit/48be84bd85c36d115e7ffa983f6c4a9cb0977e25) | bd3d180f17 |
| feature/nexo-pos-01-entitlements | [4aef1d92cd](https://github.com/lsnoglos/POS-phone/commit/4aef1d92cd0c9f6999a389166bb1685837169ad1) | 48be84bd85 |
| feature/nexo-fiscal-01-configuracion | [66491e83ec](https://github.com/lsnoglos/POS-phone/commit/66491e83ec60f63c124484f61bf9d257a373f7c0) | 4aef1d92cd |
| feature/nexo-fiscal-02-motor | [c668474a90](https://github.com/lsnoglos/POS-phone/commit/c668474a90ef0165b3b0db0cb77dd554abcae8c2) | 66491e83ec |
| feature/nexo-fiscal-03-impresion | [94b23bafcd](https://github.com/lsnoglos/POS-phone/commit/94b23bafcdffd154fbf580776285982c71451556) | c668474a90 |
| feature/nexo-fiscal-04-auditoria | [40dd276bb5](https://github.com/lsnoglos/POS-phone/commit/40dd276bb57c145f1d8dfd9e7a38119f4d8c368c) | 94b23bafcd |
| feature/nexo-google-01-drive | [b8437567a5](https://github.com/lsnoglos/POS-phone/commit/b8437567a5f0b73fec293ba6db6e5102177ba9b6) | 40dd276bb5 |
| feature/nexo-pos-02-barcodes | [7dcf87a711](https://github.com/lsnoglos/POS-phone/commit/7dcf87a7110b0fcb9dbf3f211c4b6e50a4765ad2) | b8437567a5 |
| feature/nexo-pos-03-caja | [f866caf59a](https://github.com/lsnoglos/POS-phone/commit/f866caf59ab17c98492479cd49e7e7cd01665660) | 7dcf87a711 |
| feature/nexo-pos-04-presentaciones | [2f63d257c9](https://github.com/lsnoglos/POS-phone/commit/2f63d257c9472d5533d3ce74e4c21347b83ba449) | f866caf59a |
| feature/nexo-windows-01-local | [5be55958c2](https://github.com/lsnoglos/POS-phone/commit/5be55958c2d6cd2c5b22a141b8836336d239d940) | 2f63d257c9 |
| feature/nexo-pos-05-validacion | [c65b9e7f78](https://github.com/lsnoglos/POS-phone/commit/c65b9e7f78b82fa9a3392dea6b4920ba7082c97c) | 5be55958c2 |
| feature/nexo-control-13-equipo | [95fe8cf04c](https://github.com/lsnoglos/POS-phone/commit/95fe8cf04c32308a013560ed2003c9482e04408d) | c65b9e7f78 |
| feature/nexo-pos-06-laboratorio | [8b508278b3](https://github.com/lsnoglos/POS-phone/commit/8b508278b3ee5dc9ef096954bdad053da0733ffa) | 95fe8cf04c |
| feature/nexo-pos-07-invitaciones | [837e06265a](https://github.com/lsnoglos/POS-phone/commit/837e06265ad482ffc1077c4d500409a147952605) | 8b508278b3 |
| feature/nexo-auth-02-pantallas | [6a6592c8e6](https://github.com/lsnoglos/POS-phone/commit/6a6592c8e6f50134575f5caad2c8d84616ca1aec) | 837e06265a |
| feature/nexo-google-02-transporte | [0ae5715c77](https://github.com/lsnoglos/POS-phone/commit/0ae5715c77f6d992ac37c0421570f3617f64c2ce) | 6a6592c8e6 |
| feature/nexo-google-03-recuperacion | [f52b39662c](https://github.com/lsnoglos/POS-phone/commit/f52b39662c99c0f8b4061a58d5fecc8ccab88bf6) | 0ae5715c77 |
| feature/nexo-control-14-renovacion | [e80dfb5128](https://github.com/lsnoglos/POS-phone/commit/e80dfb51287d6cc691521177da950a6e1d9fe55f) | f52b39662c |
| feature/nexo-pos-08-excel | [071a64625f](https://github.com/lsnoglos/POS-phone/commit/071a64625f605cf64ddb56e744eaeceafa103699) | e80dfb5128 |
| feature/nexo-pos-09-atajos | [0d678bd231](https://github.com/lsnoglos/POS-phone/commit/0d678bd23163b4c946dd7b8f8600dbadece8cf1c) | 071a64625f |
| feature/nexo-pos-10-fidelizacion | [6bf2f69e3e](https://github.com/lsnoglos/POS-phone/commit/6bf2f69e3e940ed45c6ba9fa92df9c298cb0bf29) | 0d678bd231 |
| feature/nexo-windows-02-conflictos | [c91ae97b31](https://github.com/lsnoglos/POS-phone/commit/c91ae97b318eb379f63701b233bcda2876dc1af7) | 6bf2f69e3e |
| feature/nexo-pos-11-etiquetas | [19ae3f79ad](https://github.com/lsnoglos/POS-phone/commit/19ae3f79ad29f5095c5eb704619234456f40c4ff) | c91ae97b31 |
| feature/nexo-fiscal-05-borradores | [22ed8b99b5](https://github.com/lsnoglos/POS-phone/commit/22ed8b99b5ad6168a532f14c595a107c61fb6630) | 19ae3f79ad |
| feature/nexo-google-04-respaldo-diario | [3745e378c8](https://github.com/lsnoglos/POS-phone/commit/3745e378c8d81bbfa02bdb07e547c708dd63a01a) | 22ed8b99b5 |

### Resultados y límites

- La ejecución [49735470468](https://github.com/lsnoglos/POS-phone/actions/runs/49735470468) en 22ed8b99 pasó las cuatro tareas, incluida la compilación Kotlin tras un fallo de descarga anterior.
- 3745e378 incorpora el programador y añade las cuatro pruebas de cálculo al flujo. En local y en control-tests de GitHub pasaron las 40 pruebas iniciales, 39 adicionales y cuatro de cálculo preexistentes. [Ejecución de la entrega funcional](https://github.com/lsnoglos/POS-phone/actions/runs/49735750152).
- Se usaron SQLite, criptografía, archivos PDF y libros XLSX reales en el entorno de prueba. Las cuentas, API de Google, Firebase, DOM de Control y transporte de Drive se simularon. La lectura óptica de CI usa un patrón sintético. No se han certificado operaciones fiscales, impresión física, cámara, lector USB/Bluetooth, crédito parcial, carga reanudable grande, revocación en hardware ni restauración sobre equipos de clientes.

feature/nexo-pos-12-unidades-configuracion desde feature/nexo-google-04-respaldo-diario (1fb10102b). Dos pruebas locales aprobadas. Migración PGlite añadida a CI. Pendiente conectar formularios.

feature/nexo-pos-13-venta-fraccionaria desde feature/nexo-pos-12-unidades-configuracion (3e4bb139d). Siete pruebas de cálculo aprobadas. El servidor separa piezas y guarda la equivalencia para devoluciones. Falta la interfaz.

feature/nexo-pos-13-venta-fraccionaria desde feature/nexo-pos-13-venta-fraccionaria (6117a9a5b). Corregido orden de datos de prueba tras rechazo de clave foránea. Sintaxis verificada. Pendiente nueva ejecución CI.

feature/nexo-pos-14-inventario-equivalencias desde feature/nexo-pos-13-venta-fraccionaria (0f928a436). Siete pruebas de cálculo aprobadas. La migración anterior pasó en PGlite. Compra por presentación y ajustes decimales. Pendientes pruebas integradas.

feature/nexo-pos-15-venta-por-importe desde feature/nexo-pos-14-inventario-equivalencias (c01745e2b). Diálogo web con teclado, sugerencias y diferencia monetaria. Siete pruebas de cálculo aprobadas. Pendiente prueba de navegador y lectores físicos.

feature/nexo-pos-16-android-medidas desde feature/nexo-pos-15-venta-por-importe (283487d9b). Android v6 escala existencias y líneas a milésimas. Conversión SQL ensayada en memoria con tres tablas, 86 pruebas Node pasan. Compilación en CI y prueba física pendientes.

feature/nexo-ui-01-investigacion desde feature/nexo-pos-16-android-medidas (5ccd88dca). Ocho referencias enlazadas y criterios de evaluación en docs/UI_UX_RESEARCH.md. Pendiente prueba con cajeros.

feature/nexo-ui-02-design-system desde feature/nexo-ui-01-investigacion (ef7731cc8). Guía en docs/DESIGN_SYSTEM.md. Cuatro combinaciones de acción y error superan 4.5 en cálculo de contraste. Falta auditoría completa.

feature/nexo-ui-03-desktop-pos desde feature/nexo-ui-02-design-system (1a303f75c). Lista y cuadrícula, carrito con desplazamiento propio y total anunciado. Siete pruebas de importes y medidas pasan. Revisión de pantalla pendiente.

feature/nexo-ui-04-android-pos desde feature/nexo-ui-03-desktop-pos (edbf4c92f). Corregidas cinco comparaciones de Kotlin detectadas por CI. Cobro fuera del desplazamiento, búsqueda en memoria. Se ejecutaron juntas las siete pruebas Node de medidas e importes, cuatro en el comando anterior de escritorio. Pendiente recompilar.

feature/nexo-ui-05-inventario desde feature/nexo-ui-04-android-pos (8d7d38ec8). Inventario web con filtros locales por nombre, código, categoría y mínimo. Tres pruebas de medidas pasan. Validar interfaz en CI.

feature/nexo-ui-06-control desde feature/nexo-ui-05-inventario (a191bb2d8). Páginas locales de 20 filas, contraste en oscuro y marcas de estado. Seis pruebas simuladas de panel pasan. Sin cambios en permisos.

feature/nexo-ui-07-fiscal desde feature/nexo-ui-06-control (6f2209716). Diez pruebas fiscales pasan. Diálogo de configuración condicionado a sesión verificada. Sin habilitar emisión ni acceso real.

feature/nexo-ui-08-accesibilidad-rendimiento desde feature/nexo-ui-07-fiscal (4d46b57a3). Script de navegador validado sintácticamente. CI ejecuta React con datos ficticios y publica capturas venta-medidas durante 14 días. No reemplaza pruebas físicas.

feature/nexo-pos-17-transacciones-medidas desde feature/nexo-ui-08-accesibilidad-rendimiento (c481d431a). Una actualización de stock por producto y factor histórico en devoluciones. Siete pruebas específicas pasan. Escenario de integración en CI. Chrome pasó en c481d431a.

feature/nexo-pos-18-pruebas-android desde feature/nexo-pos-17-transacciones-medidas (8cc376374). Comprobaciones de códigos en Android y rechazo de fracciones en altas rápidas sin unidad definida. Tres pruebas Node pasan, dos nuevas pruebas Kotlin pendientes en Actions.

feature/nexo-pos-19-devoluciones-parciales desde feature/nexo-pos-18-pruebas-android (5fa648c29). Migración 0011 y devolución parcial web. Cuatro pruebas monetarias pasan. Integración PGlite de venta y devolución pasó en 5fa648c29, ampliada con compra y rechazo de bolsa fraccionada.

feature/nexo-pos-20-comprobantes-medidas desde feature/nexo-pos-19-devoluciones-parciales (0e416a71d). Ajuste de texto en carta y térmicos. Verificación sintáctica de prueba de tres PDF. Compra, venta y devolución con PGlite pasaron en 0e416a71d.

feature/nexo-pos-21-escaneo-y-precision desde feature/nexo-pos-20-comprobantes-medidas (e9a54a2ff). Ocho pruebas de medidas e importes pasan. La cámara web pausa lecturas durante la elección y distingue leer de confirmar. Retorno del foco para puntero preciso. Validar con lector real.

## Corte de medidas y experiencia de venta · 16 de diciembre de 2026

Rama feature/nexo-pos-21-escaneo-y-precision. Código validado en [43c235138](https://github.com/lsnoglos/POS-phone/commit/43c2351389c794dee78ad50d838dd8bc4d463476), 19 commits desde 1fb10102. [Actions 49874731757](https://github.com/lsnoglos/POS-phone/actions/runs/49874731757) completó cuatro trabajos. Pasaron las 87 pruebas Node, la comprobación web, PGlite, tres formatos de PDF, Chrome, Android con pruebas JVM y el laboratorio Windows. [Instalación, alcance y pruebas](docs/MEDIDAS.md). La siguiente tarea es verificar migración y restauración Android con datos ficticios y conectar reservas al descuento transaccional. No desplegado en producción.

feature/nexo-pos-22-devoluciones-android desde c0b1cc73e. SQLite v7 y copias v2 con cajeros, monedas, equivalencias y devoluciones. Dos pruebas locales de esquema y cobertura de pestañas pasan. Pendiente operación de devolución.

feature/nexo-pos-22-devoluciones-android desde 12e875692. Dos pruebas de esquema locales pasan. Incorporadas dos pruebas JVM de redondeo y presentación. Devolución interna en córdobas, fiado limitado al saldo y pagos bancarios por confirmar externamente. Solo ventas con datos históricos v7.

feature/nexo-pos-23-restauracion-android desde e326be3cc. Dos pruebas de esquema pasan. Se añaden escenarios de actualización desde v5, reposición, caja, duplicación y reversión ante copia dañada. Robolectric pendiente de ejecución CI.

feature/nexo-pos-23-restauracion-android desde 11cfdf604. Cabeceras antiguas de turno compatibles. Fotos recuperadas en archivos nuevos y validación de importe y costo devueltos. Dos pruebas SQLite y contratos aprobadas localmente.

feature/nexo-pos-24-apartados-android desde 385e30843. SQLite v8 y copia v3. Dos pruebas locales pasan. Se añade prueba de abonos, reintentos, entrega, cancelación y restauración. Falta interfaz. Robolectric pasa en 11cfdf604.

feature/nexo-pos-24-apartados-android desde fff6afdd1. Interfaz de reserva, anticipo, abono, liquidación y reintegro. Dos pruebas locales pasan. Se limita instalación de utilidades PDF en CI a Ubuntu tras 403 de repositorio externo ajeno a las pruebas.

feature/nexo-pos-25-combos-android desde 2bd48d766. Recetas de dos a cien líneas con precios vigentes, sin descuento automático. Dos pruebas de stock de laboratorio pasan. Prueba Android añadida en Robolectric.

feature/nexo-pos-26-pagos-mixtos desde 90b87d862. SQLite v9, copia v4. Cuatro pruebas locales de esquema y laboratorio de caja pasan. Se usa Maven Central para Robolectric por fallo HTTP al obtener dependencias. Validación Android pendiente.

feature/nexo-pos-27-arqueo desde 5abf72b1a. Dos pruebas locales de laboratorio pasan. Arqueo físico reconstruido desde el efectivo local y tasas de cada venta. La tasa de cierre valora únicamente diferencias. Supone apertura en NIO.

feature/nexo-pos-28-fidelizacion desde dbf9b03cd. Precios unitarios con descuento en venta directa, se aplica el mayor sin apilar. Una prueba de laboratorio aprobada. El canje de puntos sigue aislado. Se añade prueba JVM de devolución y recálculo de fidelidad.

feature/nexo-pos-29-lotes-variantes desde decad614f. Una ficha por lote y variante, bloqueo por fecha local de Nicaragua y etiqueta histórica. Restauradas dos funciones de caja omitidas en fase 27 tras fallo de compilación. Dos pruebas locales de stock pasan. Pendiente validar en Android.

feature/nexo-pos-30-inventario-apk desde 8fb7277ab. Siete pruebas locales de esquema y laboratorio pasan. Búsqueda, filtro de vencidos, cuadrícula adaptable y APK debug con sufijo .prueba y SHA-256 en Actions. Pendiente compilar y registrar OAuth de prueba.

feature/nexo-pos-30-inventario-apk desde 08bf5b94e. Evita API 30 en Android 8 a 10, carga identificadores una vez y muestra aviso de cuenta de prueba. Siete pruebas locales pasan. Se exigen siete casos de integración en CI.

feature/nexo-pos-30-inventario-apk desde 9e36e7fff. Corte desde feature/nexo-pos-21-escaneo-y-precision, c0b1cc73e. Ver docs/ANDROID_COMERCIAL.md. CI 49883847031 en 9e36e7fff pasó los cuatro trabajos y generó APK. Próximo paso validar OAuth y migración física en entorno de prueba. No se realizó despliegue comercial.

feature/nexo-pos-31-marca desde ad4db8a77. Paleta determinista, tonos derivados, logo reducido en caché y colores de acción. Dos pruebas de esquema pasan. Contraste y extracción pendientes en JVM.

feature/nexo-pos-32-bienvenida desde 3bc237ea5. Solo debug .muestra ofrece ensayo local sin Drive y con productos ficticios opcionales. Producción conserva Google. Perfil, sugerencias, logo y acceso directo. Dos pruebas de esquema pasan. Falta conectar movimientos.

feature/nexo-pos-33-efectos desde a03a45da1. Efectos de profundidad optativos, respetan animaciones del sistema. Solucionado conflicto de nombre con GradientDrawable.colors. Dos pruebas de esquema pasan. Falta comprobar APK acumulado.
