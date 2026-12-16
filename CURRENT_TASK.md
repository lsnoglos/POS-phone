# Continuidad · feature/nexo-pos-01-entitlements

Base feature/nexo-auth-01-providers en 48be84bd. Servicio aislado valida firma por operación y deriva menú y ámbito desde licencia. Renovación explícita al conectar. Sin activar en producción.

Siguiente avance — Configuración fiscal de prueba. Faltan conexión a rutas reales, Android, temporizador y migración.
Mantener Access API cerrada, sin activación comercial ni emisión real. Sin fusionar main. Verificar el último SHA remoto y ejecutar node --test scripts/nexo-control/*.test.mjs. Pendientes Google real, Firebase y pruebas físicas.
