# Arquitectura de NEXO POS

- La web conserva TanStack, Better Auth, la identidad de servidor, las consultas por negocio y las migraciones SQL. Los contratos actuales están en `src/lib/nexo/{access,fns,money}.ts` y `migrations/0002_nexo.sql`.
- Android mantiene Kotlin, la base de operaciones SQLite de Store.kt y el flujo de GoogleCloud.kt. La hoja administrativa está separada de los libros de exportación y las copias de cada cliente.
- NEXO Control utiliza un único proyecto Apps Script privado como escritor. Su libro propio contiene metadatos comerciales. Las ventas, el inventario operativo y los documentos originales permanecen fuera de este libro.
- NEXO Access API es un segundo proyecto aislado, sin acceso al libro. Cualquier petición devuelve una denegación hasta implementar verificación de identidad y licencias. No hay autenticación por correo enviado por el cliente.

## Contrato de almacenamiento

[Schema.gs](apps-script/nexo-control/Schema.gs) fija las columnas en orden. Cada registro incluye UUID permanente, revisión e instantes UTC. Los campos con @ apuntan a la clave de otra tabla y ? indica opcionalidad. Los importes están en centavos de córdoba y las tasas en puntos básicos. Los días comerciales usan YYYY-MM-DD en America/Managua.

El propietario de NEXO se identifica por la sesión de Google y la configuración privada. ADMINISTRADORES conserva la referencia de auditoría. USUARIOS representa personas y MEMBRESIAS las vincula con NEGOCIOS. Los vendedores tienen su propia relación y no reciben acceso administrativo. El correo es información de contacto.

La inicialización comprueba la privacidad, estructura, administrador y versión. El bloqueo abarca todo el proyecto Control y no protege ediciones directas de Sheets ni operaciones de otros proyectos. Evitar ediciones manuales y mantener el libro sin compartir. Las cadenas se guardan literalmente y se rechazan fórmulas al leer.
