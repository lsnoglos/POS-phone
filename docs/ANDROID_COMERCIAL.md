# Android comercial · guía de prueba de fases 22 a 30

Base de la cadena en feature/nexo-pos-21-escaneo-y-precision, c0b1cc73e. Los cambios nuevos se concentran en la aplicación nativa. La web conserva su flujo anterior. No hay sincronización transaccional entre dispositivos.

## Instalación aislada

1. En Actions, abrir el trabajo NEXO Control checks correspondiente al commit validado. Descargar NEXO-POS-prueba y extraer el ZIP. Comparar el SHA-256 de NEXO-POS-prueba.apk con SHA256SUMS y el registro del trabajo. Esto permite detectar corrupción del archivo.
2. Instalar únicamente en un dispositivo de pruebas Android 8 o posterior. El identificador com.nexopos.free.prueba separa los datos locales. El APK de depuración no es una actualización de producción. La clave temporal del ejecutor puede variar entre compilaciones. No desinstalar una edición con datos que deban conservarse.
3. En la pantalla de acceso, comprobar paquete y SHA-1. El responsable del proyecto Google debe registrar el cliente OAuth Android con ese paquete y esa huella. Si la pantalla de consentimiento sigue en pruebas, añadir una cuenta de prueba. La autorización de Google no asigna un rol comercial central. El acceso Google sigue siendo obligatorio en esta edición nativa. Para pruebas repetibles utilizar una firma de pruebas estable mantenida fuera del repositorio.
4. Usar exclusivamente una cuenta y datos ficticios. El sufijo no aísla el Drive de una cuenta compartida. No conectar el libro del comercio. Conservar un respaldo separado antes de probar una migración. No degradar la base v9 con un APK anterior.
5. Para compilar con Java 17, SDK 35 y Gradle 8.9 ejecutar desde la raíz `gradle -p android :app:testDebugUnitTest :app:assembleDebug -PnexoLab=true`. El APK se genera en android/app/build/outputs/apk/debug.

## Recorrido de mostrador

| Área | Operación y resultado esperado |
| --- | --- |
| Devolución | Desde Historial elegir Devolver productos, indicar piezas, motivo y confirmar. Conservar la venta original. Solo líneas con equivalencia histórica desde v7. Los reembolsos de ventas en efectivo o mixtas salen de caja en córdobas. Fiado reduce el saldo del cliente hasta la deuda disponible. En pagos exclusivamente por tarjeta o transferencia gestionar primero la reversión externa. |
| Restauración | Recuperar una copia ficticia de la misma cuenta y verificar cajeros, responsable del turno, monedas y devoluciones. Ante un error en las tablas se revierte la transacción local. Copias v1 a v4, sin cifrado de extremo a extremo en este flujo. |
| Apartado | Desde Venta reservar el carrito con una referencia de cliente y anticipo opcional en córdobas. En Más → Apartados abonar, entregar al liquidar o cancelar y reintegrar. El disponible baja una vez. El anticipo entra a caja inmediatamente y la venta se reconoce al entregar. |
| Combo | Guardar de 2 a 100 líneas del carrito y volver a agregarlas. Usa precios actuales y admite editar componentes. No tiene tarifa propia. |
| Pago mixto | En el cobro seleccionar Mixto. Para C$100 recibir C$10, US$3, C$20 por tarjeta y C$10 por transferencia. A tasas 36.50 y 37, devolver US$1 más C$12.50. El efectivo equivalente sube C$70. Confirmar pagos bancarios fuera de NEXO. |
| Arqueo | En Cierre ingresar ambos totales físicos o contar por denominación. La apertura y los movimientos manuales son en córdobas. La diferencia en dólares se valora al cierre. El responsable debe comprobar físicamente que dispone de las monedas para el vuelto. |
| Promociones | En Configuración activar porcentajes enteros opcionales. En venta directa se toma el mayor entre promoción general y fidelidad por compras previas netas del cliente, excluyendo fiado. Rige al confirmar el cobro. No se aplica a apartados ni canjea puntos. |
| Variantes | En Más detalles del producto utilizar ficha y código propios por lote, talla o color. Fecha AAAA-MM-DD en horario de Nicaragua. Se admite el día de vencimiento y se bloquean días posteriores. No hay selección automática por orden de vencimiento. |
| Inventario | Buscar por nombre, lote, atributo o código. Comprobar filtros, paginación, lector y retorno con teclado en un teléfono pequeño. |

## Límites de las pruebas

Node comprueba SQL y contratos, además de las pruebas anteriores. Robolectric ejecuta Store con SQLite nativo en Android simulado API 33. La actualización desde v5 parte de un esquema preparado para el ensayo. No sustituye una copia histórica de un comercio ni una prueba física. Verificar en dispositivo el inicio con OAuth, los flujos táctiles, cámara, periféricos, impresión, Drive, rotación y cortes de energía. Verificar el aislamiento administrativo antes de permitir configuraciones a empleados. La emisión fiscal real, el servicio público de licencias y la operación multicaja continúan cerrados.

## Evidencia verificada

[Actions 49883847031](https://github.com/lsnoglos/POS-phone/actions/runs/49883847031) completó los cuatro trabajos en 9e36e7fff. Las 11 pruebas Android incluyen dos de cantidades, dos de devoluciones y siete de integración. [APK y suma de comprobación](https://github.com/lsnoglos/POS-phone/actions/runs/49883847031/artifacts/17039708411) disponibles durante 14 días desde la ejecución. El SHA-256 del APK de esta compilación es `50ab097c7d79cdad83d8014b48bee4c36442cc4f943d782a441666e681110757`. Una recompilación puede tener otra firma y suma.
