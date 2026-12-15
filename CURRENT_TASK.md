# Continuidad · NEXO Control

Última rama compatible en `feature/nexo-control-07-vendedores`. Revisar [la cadena de integración](IMPLEMENTATION_STATUS.md) antes de crear la siguiente. Mantener main sin fusionar.

La fase 2 incluye negocios, contactos, planes, matriz y gestión de vendedores. Continuar con cobros y renovaciones auditados, comisiones por pago, expedientes fiscales y consulta de auditoría.

Ejecutar `node --test scripts/nexo-control/*.test.mjs`. Siguen pendientes la validación en Apps Script con un libro privado de prueba y la inspección visual en móvil y escritorio. No exponer la hoja a clientes. Mantener Access API cerrada hasta verificar tokens y licencias. No activar emisión fiscal real.
