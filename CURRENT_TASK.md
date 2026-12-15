# Continuidad · NEXO Control

Última rama compatible en `feature/nexo-control-06-matriz`. Revisar [la cadena de integración](IMPLEMENTATION_STATUS.md) antes de crear la siguiente. Mantener main sin fusionar.

El directorio, los planes, las suscripciones y la matriz están implementados. Continuar la fase 2 con vendedores, pagos, renovaciones, comisiones, estados fiscales y auditoría.

Ejecutar `node --test scripts/nexo-control/*.test.mjs`. Siguen pendientes la validación en Apps Script con un libro privado de prueba y la inspección visual en móvil y escritorio. No exponer la hoja a clientes. Mantener Access API cerrada hasta verificar tokens y licencias. No activar emisión fiscal real.
