# Continuidad · feature/nexo-windows-02-conflictos

Base feature/nexo-pos-10-fidelizacion en 6bf2f69e. Simulación local de recepción de operaciones versionadas. Un UUID por negocio y comando, transacción de lote, resultado persistido y conflictos visibles. No existe servicio de red ni habilitación multicaja.

Siguiente avance — Revisar CI y documentación de continuidad. Antes de integración real diseñar conciliación, autorización y migración por instalación.
Mantener Access API cerrada, sin activación comercial ni emisión real. Sin fusionar main. Verificar el último SHA remoto y ejecutar node --test scripts/nexo-control/*.test.mjs. Pendientes Google real, Firebase y pruebas físicas.
