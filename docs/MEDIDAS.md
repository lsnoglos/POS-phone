# Medidas comerciales · instalación y validación

## Migrar primero en una copia

1. Respaldar la instalación anterior, la base y los identificadores. Probar recuperación en un entorno separado. Conservar el original sin escrituras durante la prueba.
2. En web, instalar con `npm ci` y ejecutar `npm run db:migrate` contra la copia tras configurar la conexión del proyecto. Las migraciones 0010 y 0011 conservan los enteros y agregan precisión a cada línea. Ventas antiguas enteras admiten devolución entera. En compilaciones intermedias sin precisión histórica, una línea ya fraccionaria admite hasta tres decimales.
3. En Android, actualizar sobre una copia de la versión anterior. SQLiteOpenHelper escala una sola vez productos, líneas de venta y de compra por 1000 al pasar a v6. Verificar saldos, historial y recuperación antes de usar. No abrir la base v6 con un binario anterior. Para revertir, aislar las operaciones posteriores y restaurar aplicación y respaldo originales juntos.
4. No intercambiar bases operativas entre cajas. No usar Sheets para arbitrar existencias. El control de planes e identidad continúa separado.

## Ensayo en mostrador

- En Inventario, una botella conserva el valor inicial de una unidad. Para arroz, abrir «Unidad y modalidad de venta», elegir libra, preguntar cantidad y tres decimales. Indicar quintal en compra con equivalencia 100. Registrar la bolsa como presentación de 5 libras con precio y código propios. Verificar el costo de compra por quintal antes de confirmar.
- Tres quintales deben sumar 300 libras. Una venta de 5.12 y una bolsa debe dejar 289.88. Repetir la solicitud con el mismo identificador debe conservar ese saldo. Devolver 0.125 en Historial web debe dejar 290.005. Verificar que media bolsa sea rechazada. La venta original conserva su cantidad.
- Con pollo, abrir la línea de 2.54, ajustar a 2.12 y confirmar. Usar F2 para buscar, F4 para escanear y F8 para revisar en web. Probar Escape, Enter y toque. Un carrito abierto no reserva mercancía.
- A C$18 por libra, C$50 a dos decimales sugiere 2.78 libras y C$50.04. Ajustar el peso antes de aceptar. El cálculo usa mitad hacia arriba por línea. Las promociones por cantidad pueden cambiar la diferencia. Revisar descuentos e impuestos en el total final.

## Evidencia y límites

- `node --test scripts/nexo-control/*.test.mjs src/lib/nexo/money.test.ts` incluye simulaciones de Apps Script, permisos y pruebas de cálculo. Usar dependencias del flujo de Actions.
- Con Node 24 y dependencias web, `node scripts/measure-db.mjs` ejecuta servicios de compra, venta y devolución en PGlite aislado, con adaptador de conexión de prueba. Genera PDF internos de 58 mm, 80 mm y carta y verifica texto decimal y unidades.
- `node scripts/measure-browser.mjs` requiere Chrome. Monta el componente React, verifica foco, exceso de stock, teclado y toque simulado. [Dos capturas de la ejecución](https://github.com/lsnoglos/POS-phone/actions/runs/49874731757/artifacts/17034973126) disponibles durante 14 días. No cubre la sesión completa.
- `gradle -p android :app:compileDebugKotlin :app:testDebugUnitTest` verifica compilación y dos casos JVM de conversión y existencias. La migración SQL se ensayó por separado en SQLite en memoria. Pendientes actualización real, restauración, cámara, lectores USB y Bluetooth, impresoras, balanzas y rendimiento físico.
- Android permite una presentación adicional por producto y web hasta doce. En Android crear primero el producto fraccionario en Inventario. La devolución parcial está conectada en web. El adaptador de balanza web carece de protocolo de fabricante. Windows permanece en laboratorio.
- Falta unir reservas, apartados, combos y NEXO Fiscal a la operación comercial. El formulario fiscal requiere sesión verificada y permanece cerrado sin ella. No se probó producción, cumplimiento AA completo ni autorización DGI.
