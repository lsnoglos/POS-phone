// Only entry points without a trailing underscore may be called from the private app.
function ownerEmail_(config) {
  const normalize = value => String(value || "").trim().toLowerCase();
  const owner = normalize(config.getProperty("NEXO_OWNER_EMAIL"));
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(owner) ||
      normalize(Session.getActiveUser().getEmail()) !== owner ||
      normalize(Session.getEffectiveUser().getEmail()) !== owner) {
    throw new Error("Acceso administrativo denegado");
  }
  return owner;
}

function withControl_(initialize, operation) {
  const config = PropertiesService.getScriptProperties();
  const email = ownerEmail_(config);
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(15000)) throw new Error("Control ocupado. Vuelva a intentar");
  try {
    const schema = controlSchema_();
    let id = config.getProperty("NEXO_CONTROL_SHEET_ID");
    let adminId = config.getProperty("NEXO_CONTROL_ADMIN_ID");
    let created = false;
    if (!id) {
      if (!initialize) throw new Error("Inicialice NEXO Control");
      // A timeout after creation must never cause a second empty ledger on retry.
      if (adminId) throw new Error("Instalación interrumpida. Verifique el libro original");
      adminId = Utilities.getUuid();
      config.setProperty("NEXO_CONTROL_ADMIN_ID", adminId);
      id = createControlBook_(schema, initialControlData_(email, adminId));
      config.setProperty("NEXO_CONTROL_SHEET_ID", id);
      created = true;
    }
    if (!adminId) throw new Error("Falta el vínculo del administrador");
    const book = readControlBook_(id, schema);
    const admins = book.tables.ADMINISTRADORES;
    if (admins.length !== 1 || admins[0].id !== adminId || admins[0].correo !== email ||
        admins[0].rol !== "superadmin" || admins[0].estado !== "activo") {
      throw new Error("Administrador inválido o suspendido");
    }
    const versions = book.tables.VERSIONES.filter(v => v.componente === "control" && v.estado === "vigente");
    if (versions.length !== 1 || versions[0].version !== "1") {
      throw new Error("Versión de Control incompatible");
    }
    validateControl_(schema, book.tables);
    if (!initialize && !checkCatalog_(book.tables)) throw new Error("Inicialice el catálogo de Control");
    return operation({ ...book, schema, adminId, created });
  } finally {
    lock.releaseLock();
  }
}

function controlSummary_(book) {
  return {
    creado: book.created, tablas: Object.keys(book.tables).length,
    negocios: book.tables.NEGOCIOS.length, planes: book.tables.PLANES.length,
    modulos: book.tables.MODULOS.length, asignaciones: book.tables.PLAN_MODULOS.length,
  };
}

function inicializarControl() {
  return withControl_(true, installCatalog_);
}

function verificarControl() {
  return withControl_(false, controlSummary_);
}
