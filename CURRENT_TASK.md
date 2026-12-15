# Continuidad · NEXO Control

Última rama compatible en `feature/nexo-control-05-panel`. Revisar [la cadena de integración](IMPLEMENTATION_STATUS.md) antes de crear la siguiente. Mantener main sin fusionar.

El directorio de negocios y usuarios ya está en la fase 2. Continuar con los editores de planes y suscripciones y la matriz, después con vendedores, pagos, renovaciones, comisiones y expedientes fiscales.

Ejecutar `node --test scripts/nexo-control/*.test.mjs`. Siguen pendientes la validación en Apps Script con un libro privado de prueba y la inspección visual en móvil y escritorio. No exponer la hoja a clientes. Mantener Access API cerrada hasta verificar tokens y licencias. No activar emisión fiscal real.
