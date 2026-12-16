function teamTerms_(book, id) {
  const day = Utilities.formatDate(new Date(), "America/Managua", "yyyy-MM-dd");
  const row = businessMatrix_(book.tables, day).filas.find(r => r.negocio_id === id);
  if (!row) throw new Error("Negocio desconocido");
  return row;
}

function editarUsuarioControl(id, revision, fields) {
  return withControl_(false, book => {
    requireFields_(fields, ["nombre", "estado"]);
    const user = book.tables.USUARIOS.find(u => u.id === id);
    if (!user) throw new Error("Contacto desconocido");
    const patch = { ...fields };
    if ("estado" in patch) {
      if (!["activo", "suspendido"].includes(patch.estado)) throw new Error("Estado inválido");
      if (patch.estado === "activo" && !user.google_sub && !user.firebase_uid) patch.estado = "pendiente";
    }
    commitControl_(book, null, [reviseControl_("USUARIOS", id, revision, patch)]);
    return { id };
  });
}

function guardarEmpleadoControl(id, userId, revision, fields) {
  return withControl_(false, book => saveEmployee_(book, id, userId, revision, fields));
}

function saveEmployee_(book, id, userId, revision, fields) {
  requireFields_(fields, ["rol", "estado", "permisos"]);
  const terms = teamTerms_(book, id);
  const user = book.tables.USUARIOS.find(u => u.id === userId);
  const old = book.tables.MEMBRESIAS.find(m => m.negocio_id === id && m.usuario_id === userId);
  if (!user || (old ? old.revision : 0) !== revision) throw new Error("Contacto o revisión inválida");
  if (old && ["owner"].includes(old.rol) || fields.rol === "owner" ||
      old && ["revocado","invitado"].includes(old.estado)) throw new Error("Membresía protegida");
  const status = fields.estado || (old ? old.estado : "activo");
  if (!["activo","suspendido","revocado"].includes(status) || !old && status !== "activo")
    throw new Error("Estado inválido");
  if (status === "activo" && (!old || old.estado !== "activo")) {
    if (user.estado === "suspendido" || !["activa","prueba"].includes(terms.estado) ||
        !terms.funciones.EMPLEADOS.contratado) throw new Error("Alta no autorizada");
    if (terms.usuarios_ocupados >= terms.condiciones.usuarios) throw new Error("Sin cupos");
  }
  const patch = { ...fields, estado: status };
  const change = old ? reviseControl_("MEMBRESIAS", old.id, revision, patch) :
    insertControl_("MEMBRESIAS", { negocio_id:id, usuario_id:userId, ...patch });
  commitControl_(book, id, [change]);
  return { id:change.id };
}
