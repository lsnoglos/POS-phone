# Continuidad · NEXO Control

Última rama compatible en `feature/nexo-control-08-pagos`. Revisar [la cadena de integración](IMPLEMENTATION_STATUS.md) antes de crear la siguiente. Mantener main sin fusionar.

La fase 2 cubre hasta el registro de pagos, renovaciones y comisiones. Continuar con estados de expedientes fiscales y consulta de auditoría. Preservar el bloqueo de la emisión y de cualquier verificación no respaldada.

Ejecutar `node --test scripts/nexo-control/*.test.mjs`. Siguen pendientes la validación en Apps Script con un libro privado de prueba y la inspección visual en móvil y escritorio. No exponer la hoja a clientes. Mantener Access API cerrada hasta verificar tokens y licencias. No activar emisión fiscal real.
