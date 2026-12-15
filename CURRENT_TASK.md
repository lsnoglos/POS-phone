# Continuidad · NEXO Control

El código de la fase 1 queda en `feature/nexo-control-04-negocios`. No se ha desplegado en Google ni fusionado con main. Revisar [la cadena de ramas](IMPLEMENTATION_STATUS.md) y [la instalación privada](apps-script/README.md). Ejecutar `node --test scripts/nexo-control/*.test.mjs`.

1. Validar la instalación en un libro privado de prueba del propietario. Comprobar los 16 encabezados, las 87 relaciones, los ID tras una segunda ejecución y la denegación por falta de sesión. No usar datos reales de clientes en las pruebas.
2. Crear la siguiente rama desde este avance. En la fase 2 construir el panel privado sobre las funciones de catálogo, registro, consulta y matriz. Incluir las interfaces administrativas específicas para pagos, renovaciones, vendedores, comisiones y estados fiscales. Hoy estas últimas tablas solo tienen modelo, validación y persistencia interna.
3. Mantener la API de clientes cerrada. La matriz es informativa. La elección de empleados al reducir el cupo, la autorización por tokens, el bloqueo operativo y la exportación histórica del propietario corresponden a fases posteriores.

No exponer comandos genéricos, selectores de tablas o identificadores del libro al navegador. Usar siempre los controles de sesión y revisión. No cambiar la base transaccional de los clientes.
