// Owner-only administrative records. A pending contact is not a sign-in identity.
function registrarUsuarioControl(fields) {
  return withControl_(false, book => {
    requireFields_(fields, ["nombre", "correo"]);
    if (typeof fields.correo !== "string") throw new Error("Falta el correo de contacto");
    const correo = fields.correo.trim().toLowerCase();
    if (book.tables.USUARIOS.some(row => row.correo === correo)) {
      throw new Error("Contacto existente. Revise la identidad antes de asociarla");
    }
    const contact = insertControl_("USUARIOS", { nombre: fields.nombre, correo, estado: "pendiente" });
    commitControl_(book, null, [contact]);
    return { id: contact.id, estado: "pendiente" };
  });
}

function listarUsuariosControl() {
  return withControl_(false, book => book.tables.USUARIOS.map(
    ({ id, nombre, correo, estado, revision }) => ({ id, nombre, correo, estado, revision })
  ));
}

function activePlan_(book, id) {
  const plan = book.tables.PLANES.find(row => row.id === id && row.estado === "activo");
  if (!plan) throw new Error("Plan inexistente o suspendido");
  return plan;
}

function registrarNegocioControl(fields) {
  return withControl_(false, book => {
    requireFields_(fields, [
      "nombre", "propietario_id", "plan_id", "inicio", "vencimiento",
      "prueba_hasta", "vendedor_id", "referencia_pos",
    ]);
    const owner = book.tables.USUARIOS.find(row => row.id === fields.propietario_id);
    if (!owner || owner.estado === "suspendido") throw new Error("Propietario inexistente o suspendido");
    if (fields.vendedor_id != null) activeSeller_(book, fields.vendedor_id);
    const plan = activePlan_(book, fields.plan_id);
    if (!validDate_(fields.inicio, false) || !validDate_(fields.vencimiento, false)) {
      throw new Error("Fechas de alta inválidas");
    }
    let trial = fields.prueba_hasta;
    if (trial === undefined && plan.prueba_dias > 0) {
      // Inclusive calendar days. Cap before addition to avoid crossing the contract end.
      const start = Date.parse(fields.inicio);
      const end = Math.min(Date.parse(fields.vencimiento), start + (plan.prueba_dias - 1) * 86400000);
      trial = new Date(end).toISOString().slice(0, 10);
    }
    const business = insertControl_("NEGOCIOS", {
      nombre: fields.nombre, propietario_id: owner.id, estado: "activo",
      vendedor_id: fields.vendedor_id, referencia_pos: fields.referencia_pos,
    });
    const membership = insertControl_("MEMBRESIAS", {
      negocio_id: business.id, usuario_id: owner.id, rol: "owner", estado: "activo",
    });
    const subscription = insertControl_("SUSCRIPCIONES", {
      negocio_id: business.id, plan_id: plan.id, estado: trial ? "prueba" : "activa",
      inicio: fields.inicio, vencimiento: fields.vencimiento, prueba_hasta: trial,
    });
    commitControl_(book, business.id, [business, membership, subscription]);
    return { negocio_id: business.id, membresia_id: membership.id, suscripcion_id: subscription.id };
  });
}

function editarNegocioControl(businessId, revision, fields) {
  return withControl_(false, book => {
    requireFields_(fields, ["nombre", "estado", "vendedor_id"]);
    if (fields.vendedor_id != null) activeSeller_(book, fields.vendedor_id);
    commitControl_(book, businessId, [reviseControl_("NEGOCIOS", businessId, revision, fields)]);
    return businessRecords_(book, businessId);
  });
}

function obtenerNegocioControl(businessId) {
  return withControl_(false, book => businessRecords_(book, businessId));
}

function editarSuscripcionControl(businessId, revision, fields, modules) {
  return withControl_(false, book => {
    const sub = book.tables.SUSCRIPCIONES.find(row => row.negocio_id === businessId);
    if (!sub || sub.revision !== revision) throw new Error("Suscripción inexistente o revisión obsoleta");
    requireFields_(fields, [
      "plan_id", "estado", "inicio", "vencimiento", "prueba_hasta",
      "mensual_centavos", "usuarios", "cajas", "dispositivos", "sucursales",
    ]);
    if (fields.plan_id !== undefined) activePlan_(book, fields.plan_id);
    const changes = [];
    if (Object.keys(fields).length) changes.push(reviseControl_("SUSCRIPCIONES", sub.id, revision, fields));
    for (const patch of modules || []) {
      requireFields_(patch, ["modulo_id", "ajuste", "revision"]);
      const current = book.tables.NEGOCIO_MODULOS.find(row =>
        row.negocio_id === businessId && row.modulo_id === patch.modulo_id);
      if (current) {
        changes.push(reviseControl_("NEGOCIO_MODULOS", current.id, patch.revision, { ajuste: patch.ajuste }));
      } else {
        if (patch.revision !== 0) throw new Error("Conflicto de revisión en NEGOCIO_MODULOS");
        changes.push(insertControl_("NEGOCIO_MODULOS", {
          negocio_id: businessId, modulo_id: patch.modulo_id, ajuste: patch.ajuste,
        }));
      }
    }
    commitControl_(book, businessId, changes);
    return businessRecords_(book, businessId);
  });
}
