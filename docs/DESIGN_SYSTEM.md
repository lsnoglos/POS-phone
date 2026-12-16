# NEXO · Guía de interfaz

El POS web define los valores en src/styles.css. Control y Android se distribuyen por separado. Usar los mismos significados, con estilos propios de cada plataforma.

- Papel #f4f0e6, superficie #fffdf8, texto #1b1914, acción #0f6e62 y error #a53e20. En oscuro usar papel #121410, superficie #1c1f19, texto #f3efe6, acción #3dbea8 y error #f08a62.
- Outfit o sans del sistema a 14–16 px, títulos Fraunces 20–30 px y total de 24 px. Números tabulares. Ritmo de 4, 8, 12 y 16 px. Tarjetas de 14 px de radio y sombra tenue.
- Usar Button, TextInput y Modal del POS. Una acción principal por grupo. Campos y selectores con etiqueta persistente, unidad y ayuda. Iconos con nombre accesible. Área táctil objetivo de 48 dp en Android. Mantener anillo de foco de 3 px en web.
- Tablas de filas compactas con cabeceras, filtro y paginación. Mostrar estado con palabras además del color. En teléfono priorizar acciones frecuentes abajo y menú secundario arriba.
- Notificar cambios sin tomar el foco. Al cargar, indicar la tarea. Ante lista vacía indicar el siguiente paso. Ante error, conservar datos y explicar cómo corregir. Confirmar vaciado de carrito. Escape cancela el diálogo de peso.
- Fiscal debe mostrar el estado y la advertencia de muestra incluso al imprimir. La disponibilidad siempre depende de la autorización.
