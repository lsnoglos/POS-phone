// Private administrative tracking only. Never authorizes fiscal issuance.
function fiscalFields_(book, fields) {
  requireFields_(fields, ["sucursal", "numero", "fecha"]);
  const clean = {};
  for (const key of Object.keys(fields)) {
    if (fields[key] !== null && typeof fields[key] !== "string") throw new Error("Campo fiscal inválido");
    clean[key] = fields[key] === null ? null : fields[key].trim() || null;
  }
  if (clean.fecha && (!validDate_(clean.fecha, false) ||
      clean.fecha > Utilities.formatDate(new Date(), "America/Managua", "yyyy-MM-dd"))) {
    throw new Error("Fecha de autorización inválida");
  }
  return clean;
}

function registrarExpedienteControl(businessId, fields) {
  return withControl_(false, book => {
    businessRecords_(book, businessId);
    const clean = fiscalFields_(book, fields);
    const record = insertControl_("AUTORIZACIONES_FISCALES", {
      ...clean, negocio_id: businessId, estado: "pendiente",
    });
    commitControl_(book, businessId, [record]);
    return { id: record.id, estado: "pendiente" };
  });
}

function expedienteControl_(book, businessId, id, revision) {
  const record = book.tables.AUTORIZACIONES_FISCALES.find(r => r.id === id && r.negocio_id === businessId);
  if (!record || record.revision !== revision) throw new Error("Expediente inexistente o revisión obsoleta");
  return record;
}

function editarExpedienteControl(businessId, id, revision, fields) {
  return withControl_(false, book => {
    const record = expedienteControl_(book, businessId, id, revision);
    if (record.estado !== "pendiente") throw new Error("Solo se editan expedientes pendientes");
    const clean = fiscalFields_(book, fields);
    commitControl_(book, businessId, [reviseControl_("AUTORIZACIONES_FISCALES", id, revision, clean)]);
    return businessRecords_(book, businessId);
  });
}

function resolverExpedienteControl(businessId, id, revision, estado) {
  return withControl_(false, book => {
    const record = expedienteControl_(book, businessId, id, revision);
    if (!((record.estado === "pendiente" && ["rechazada", "revocada"].includes(estado)) ||
          (record.estado === "verificada" && estado === "revocada"))) {
      throw new Error("Transición fiscal no permitida");
    }
    if (estado === "revocada" && (!record.numero || !record.fecha)) {
      throw new Error("Registre número y fecha antes de anotar una revocación");
    }
    commitControl_(book, businessId, [reviseControl_("AUTORIZACIONES_FISCALES", id, revision, { estado })]);
    return businessRecords_(book, businessId);
  });
}
