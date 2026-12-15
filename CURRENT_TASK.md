# Fase 1 · Catálogo comercial

Último avance en `feature/nexo-control-02-integridad`. El almacenamiento privado ya valida el estado completo y escribe cambios junto a la auditoría. Partir de esta rama para sembrar planes y módulos una sola vez, conservar ajustes y separar la contratación de la disponibilidad técnica.

Ejecutar `node --test scripts/nexo-control/*.test.mjs`. No conectar aún los clientes al libro. Los comandos internos de [Repository.gs](apps-script/nexo-control/Repository.gs) no constituyen una interfaz pública.
