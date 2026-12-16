# Expediente preliminar · NEXO POS · MUESTRA SIN VALIDEZ FISCAL

Documento de trabajo al 15 de diciembre de 2026. No presentar como autorización. Uso exclusivo con información ficticia.

## Ficha y manual técnico

Motor demo-1 en JavaScript para Node y SQLite local. Un negocio, estación, sucursal y serie por archivo aislado. Control separado en Apps Script. PDF de laboratorio en Python. No existe conexión comercial con clientes. Identificar antes de presentar al autor, proveedor, acceso al código fuente, módulos integrados, soporte, fecha y documento de adquisición. Anexar datos comprobados del contribuyente.

Ejecutar node --test scripts/nexo-control/fiscal-demo.test.mjs con las dependencias del README. La función openDemo fija configuración al crear el archivo. issue asigna consecutivo bajo bloqueo de escritura y conserva una instantánea. Usar una clave de solicitud estable para reintentos. La versión demo-1 redondea por línea a centavos con mitades ascendentes para magnitudes positivas. Cambiar reglas exige nueva versión y pruebas de reproducción histórica. Los disparadores impiden edición ordinaria, no protegen contra un administrador del archivo.

## Manual de usuario del laboratorio

1. Usar la configuración de ejemplo de fiscal-demo.test.mjs en una carpeta de prueba. Seleccionar serie, rango y estación antes del primer documento. No usar RUC reales.
2. Revisar productos, cantidad en milésimas, descuentos en centavos, tratamiento y moneda. En cuota fija el motor rechaza tasas distintas de cero. Esta política experimental requiere confirmación tributaria.
3. Emitir la muestra con issue, abrir con read y elegir papel mediante options.paper. Ejemplo de contado en serie D número 7, un artículo de C$11,50 con impuesto ilustrativo incluido de C$1,50 y base C$10,00. MUESTRA SIN VALIDEZ FISCAL.
4. Para corregir registrar anulación o nota total con ID original y motivo. No borrar. Para otra copia usar reprint con actor y enviar el resultado al renderizador PDF. Revisar events al cierre.
5. Consultar report con fecha inicial y final inclusivas en Managua y sucursal. Separar NIO y USD. Exportar con exportJSON a almacenamiento privado. Este archivo sin cifrar requiere protección adicional.

## Seguridad y contingencia

Ante pérdida de energía, detener emisiones y preservar archivo y journal. Recuperar en carpeta separada y confrontar integridad, estación, negocio, último consecutivo e historial. No reiniciar números ni abrir otra caja. Registrar contingencias de prueba separadas de ventas. Confirmar formalmente procedimiento manual, conciliación y reanudación. Ensayar recuperación antes de operar. No enviar respaldos al libro central.

## Matriz de evidencias y consultas

| Tema | Evidencia de laboratorio | Confirmar oficialmente |
| --- | --- | --- |
| Autorización | Expediente administrativo y bloqueo | Trámite por contribuyente, fecha inicial y requisitos del proveedor |
| Formatos | PDF con leyenda | Impresión térmica, imprentas, preimpresos, campos, copias y conservación |
| Acceso | Pruebas RSA y adaptador de identidad | Aceptación de Google o Firebase y evidencias requeridas |
| Respaldo | Exportación local | Drive, cifrado, periodicidad, custodia y retención |
| Numeración | SQLite, bloqueo y reversión | Series por sucursal o dispositivo, múltiples cajas y contingencia |
| Versiones | demo-1 | Notificación y aprobación de actualizaciones |
| Impuestos | Pruebas de tratamientos y redondeo | Cuota fija, Ley 822 y reglamento, exoneraciones y tasas vigentes |
| Contabilidad | Sin integración certificada | Autorización separada para sistemas contables computarizados y Código Tributario |

## Borrador de solicitud

A la Dirección General de Ingresos de Nicaragua

Yo, [nombre y representación acreditada], en representación de [razón social y RUC], solicito orientación y revisión para el uso del sistema de facturación computarizada NEXO POS [versión], en [domicilio, sucursales y series], con inicio previsto [fecha sujeta a aprobación]. Adjunto [relación de documentos comprobados del proveedor, contrato, ficha, manuales, evidencias de seguridad y respaldo, muestras y contingencia]. Solicito confirmar las formalidades y condiciones aplicables antes de iniciar operaciones.

[Firma, fecha, identificación y medio de contacto]

## Fuentes consultadas

- [DGI, pregunta 8](https://www.dgi.gob.ni/FAQ/otros_tramites.htm), referencia administrativa a DT 09-2007.
- [Transcripción secundaria de DT 09-2007](https://www.leybook.com/doc/2324).
- [Aviso DGI sobre imprentas autorizadas](https://www.dgi.gob.ni/pdfNoticia/4698).

Pendiente cotejar versiones oficiales consolidadas, reformas y criterio escrito aplicable a esta implementación. Ningún documento generado en esta fase es fiscalmente válido.
