# Continuidad · feature/nexo-pos-10-fidelizacion

Base feature/nexo-pos-09-atajos en 0d678bd2. Libro de puntos SQLite por cliente y negocio con tasa histórica, canjes y reversión idempotente. Cancelar una venta ya canjeada permite saldo negativo y bloquea nuevos canjes.

Siguiente avance — Diseño y ensayo de conflictos transaccionales sin activar varias cajas. Vincular puntos al cierre de venta antes de producción.
Mantener Access API cerrada, sin activación comercial ni emisión real. Sin fusionar main. Verificar el último SHA remoto y ejecutar node --test scripts/nexo-control/*.test.mjs. Pendientes Google real, Firebase y pruebas físicas.
