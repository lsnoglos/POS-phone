# Continuidad · feature/nexo-pos-05-validacion

Base feature/nexo-windows-01-local en 5be55958. CI incluye validación web, Android, Windows y decodificación óptica. Corregida selección de Node en PowerShell tras detectar varios ejecutables en el runner.

Siguiente avance — Comprobar resultados de Actions y corregir errores. Pendiente hardware.
Mantener Access API cerrada, sin activación comercial ni emisión real. Sin fusionar main. Verificar el último SHA remoto y ejecutar node --test scripts/nexo-control/*.test.mjs. Pendientes Google real, Firebase y pruebas físicas.
