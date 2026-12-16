function doGet() {
  // Validate both the Google session and the private installation before serving the shell.
  withControl_(false, controlSummary_);
  return HtmlService.createTemplateFromFile("Index").evaluate()
    .setTitle("NEXO Control")
    .addMetaTag("viewport", "width=device-width, initial-scale=1");
}

function panelPart_(name) {
  if (!["Styles", "Client", "Directory", "Plans", "Sellers", "Billing", "FiscalRecords"].includes(name)) throw new Error("Recurso inválido");
  return HtmlService.createHtmlOutputFromFile(name).getContent();
}

function obtenerPanelControl() {
  return withControl_(false, book => {
    const day = Utilities.formatDate(new Date(), "America/Managua", "yyyy-MM-dd");
    const matrix = businessMatrix_(book.tables, day);
    billingSummary_(book.tables, matrix);
    const businesses = new Map(book.tables.NEGOCIOS.map(b => [b.id, b]));
    for (const row of matrix.filas) {
      const b = businesses.get(row.negocio_id);
      row.propietario_id = b.propietario_id;
      row.solicitud = JSON.parse(PropertiesService.getScriptProperties().getProperty("seats."+b.id) || "null");
      row.estado_negocio = b.estado;
      row.vendedor_id = b.vendedor_id;
      row.expedientes = { cantidad: book.tables.AUTORIZACIONES_FISCALES.filter(a => a.negocio_id === b.id).length };
    }
    return {
      matriz: matrix,
      catalogo: catalogView_(book),
      vendedores: book.tables.VENDEDORES.map(({ id, usuario_id, estado, revision, comision_pb }) =>
        ({ id, usuario_id, estado, revision, comision_pb })),
      usuarios: book.tables.USUARIOS.map(({ id, nombre, correo, estado, revision }) => ({ id, nombre, correo, estado, revision })),
      miembros: book.tables.MEMBRESIAS.map(({ id, revision, usuario_id, negocio_id, rol, estado, permisos }) =>
        ({ id, revision, usuario_id, negocio_id, rol, estado, permisos })),
    };
  });
}
