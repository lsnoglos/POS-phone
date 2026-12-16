# Continuidad · feature/nexo-google-03-recuperacion

Base feature/nexo-google-02-transporte en 0ae5715c. Copia consistente mediante API de respaldo SQLite, recuperación de clave con RSA-OAEP independiente, validación de negocio, integridad y secuencia antes de restaurar en archivo nuevo.

Siguiente avance — Validación de CI, revisión de pendientes y rutas de migración. Falta custodia externa y ejecución programada.
Mantener Access API cerrada, sin activación comercial ni emisión real. Sin fusionar main. Verificar el último SHA remoto y ejecutar node --test scripts/nexo-control/*.test.mjs. Pendientes Google real, Firebase y pruebas físicas.
