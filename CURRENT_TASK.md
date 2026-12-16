# Continuidad · feature/nexo-pos-07-invitaciones

Base feature/nexo-pos-06-laboratorio en 8b508278. Invitaciones POS web con identidad de sesión preexistente, token aleatorio de 160 bits y digest ligado al ID. Solo propietario asigna permisos o invita. Lista vacía deniega permisos.

Siguiente avance — Validar CI y migración web. El equipo local sigue separado de Control hasta disponer de vínculo de identidad confiable.
Mantener Access API cerrada, sin activación comercial ni emisión real. Sin fusionar main. Verificar el último SHA remoto y ejecutar node --test scripts/nexo-control/*.test.mjs. Pendientes Google real, Firebase y pruebas físicas.
