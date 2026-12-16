# Continuidad de NEXO POS

Verificar primero el último corte al final de este documento. Los apartados previos son históricos. No fusionar main.

## Qué se puede probar

| Área | Conectado en código | Todavía aislado o pendiente |
| --- | --- | --- |
| Control | Panel privado, contactos, filtros, membresías, estados y cupos | Instalar y validar con cuenta de prueba. La selección por el dueño, las invitaciones internas y la solicitud de ampliación permanecen privadas. |
| POS web | Google anterior, invitación personal por ID de cuenta, código interno, etiquetas, Excel por pegado o TSV, atajos y borrador WhatsApp | Las membresías locales anteriores no se sincronizan con Control. No confundirlas con el registro central. |
| Android | SQLite anterior, etiquetas QR y CODE 128, selección de libro por ID y menor alcance de exportación | Instalar APK de prueba y revisar OAuth en dispositivo. El JSON anterior de Android sigue sin cifrar. |
| Acceso | Firma RSA interna, proveedor y verificador inyectables, pruebas de permisos y renovación | Sin credenciales reales, enlace seguro de sujetos, canje de sesión ni cobertura completa de rutas. Access API permanece cerrada. |
| Fiscal | Formularios en código ocultos sin sesión, servicio demostrativo y motor SQLite en laboratorio | No hay flujo conectado de extremo a extremo. Verificar requisitos, plantillas y actualización de series. Solo reversiones totales. |
| Respaldos | Copia diaria, recuperación RSA-OAEP, cifrado AES-GCM, Drive y restauración separada en laboratorio | Integrar llavero, autorización del dueño, servicio persistente y subida reanudable para más de 5 MB. |
| Comercial | Medidas, compras y cobro en web y Android. Devolución parcial web | Android incorpora apartados, combos y descuentos. Continúan pendientes en web los flujos equivalentes de reserva y combo. Devolución nativa incorporada desde v7. |
| Windows | Instalador de consola de prueba por usuario y base local | Sin edición gráfica, actualizador firmado ni multicaja. Los conflictos se simulan localmente. |

## Siguiente trabajo prioritario

1. En un proyecto de pruebas ejecutar [instalación privada](apps-script/README.md) y [configuración Firebase](apps-script/FIREBASE.md). No entregar secretos por chat ni guardarlos en el repositorio. No activar módulos solo para que aparezcan.
2. Implementar alta verificada de sujeto y puente privado entre el servicio de identidad y Control. Probar una cuenta en dos negocios y revocar solo una membresía. El ID de sesión heredado no equivale al UID Firebase. No enlazar por correo.
3. Integrar permisos en rutas, servicios, exportación histórica y motores de web y Android mediante migración reversible. Ensayar primero con instalaciones clonadas sin datos personales. Mantener licencias comerciales inactivas hasta completar la matriz de denegación.
4. Avanzar en paralelo con cobertura funcional del laboratorio fiscal, impresión y restauración. [Expediente preliminar](apps-script/EXPEDIENTE-DGI.md). No habilitar emisión real ni múltiples cajas.

## Migración y reversión

- Obtener respaldo independiente y probar la recuperación en carpeta separada. Conservar aplicación, esquema e identificadores originales. Nunca cargar el laboratorio sobre la base del cliente.
- Al cambiar la web, reemitir invitaciones antiguas de seis caracteres. Las cuentas existentes conservan sus membresías. Revisar listas de permisos vacías, ahora significan denegación. Solo el dueño puede crear invitaciones o editar privilegios.
- En Android conservar la cuenta y el ID del libro existente. Si el archivo no se puede abrir con drive.file, detener la exportación y revisar la autorización. No sustituir el libro anterior.
- Si falla la migración, conservar el diagnóstico sin credenciales, detener el nuevo flujo y volver a la instalación anterior aislada sin sobrescribir transacciones. No usar el flujo antiguo de invitaciones una vez migrado.
- Validar con las instrucciones de pruebas del README. La carpeta laboratorio no es parte del paquete web ni un servicio público.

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
