# Estado de implementación

| Rama | Depende de | Entrega | Validación local |
| --- | --- | --- | --- |
| `feature/nexo-control-01-base` | `main` en `e7d2e47` | Dos proyectos privados, esquema de 16 tablas, inicialización, verificación y registro de instalación | 7 pruebas de arranque, privacidad, concurrencia y denegación |
| `feature/nexo-control-02-integridad` | `feature/nexo-control-01-base` en `35dc701` | Validaciones de esquema y relaciones, aislamiento, revisiones y escritura por lote auditada | 13 pruebas acumuladas. Incluyen cruces de negocio, fallo de lote y conflicto de revisión |

Las ramas son acumulativas. Revisar el diferencial de cada rama contra su padre, integrar en orden o revisar la última completa. No fusionar automáticamente. Ningún cambio en los clientes web y Android, sus datos o la autenticación actual.

Las pruebas de Node ejecutan los archivos .gs con sustitutos locales de los servicios de Google. Quedan pendientes la prueba en una cuenta privada real, el despliegue y la integración con los clientes. Ver [CURRENT_TASK.md](CURRENT_TASK.md).
