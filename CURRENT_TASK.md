# Continuidad · NEXO Control

Última rama de trabajo: `feature/nexo-control-09-expedientes-continuacion`. Mantener main sin fusionar. Contiene el flujo de CI y el registro administrativo de expedientes fiscales, resolución no verificadora y consulta de auditoría por negocio.

Siguiente fase: gestión de empleados e invitaciones, límites por plan, suspensión vinculada y permisos. No emitir licencias hasta verificar identidad real y proteger las operaciones del POS. Mantener Access API cerrada. El motor fiscal y sus formatos son entregas posteriores; no afirmar autorización DGI.

Ejecutar `node --test scripts/nexo-control/*.test.mjs` o consultar NEXO Control checks. Pendientes instalación real en Apps Script y revisión visual en móvil/escritorio. No usar datos reales aún.
