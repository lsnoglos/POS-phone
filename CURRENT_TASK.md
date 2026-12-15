# Fase 1 · Base administrativa

Último avance en `feature/nexo-control-01-base`. La inicialización y los controles de acceso están disponibles en [apps-script](apps-script/README.md).

El siguiente avance debe partir de esta rama. Validar tipos, claves, relaciones y alcance del negocio en lectura y escritura. Agrupar las modificaciones y su auditoría en una sola operación. Después, inicializar planes y módulos sin sobrescribir personalizaciones.

Ejecutar `node --test scripts/nexo-control/*.test.mjs` antes de publicar. Conservar la separación de proyectos, la cuenta del propietario en propiedades privadas y la API de clientes cerrada.
