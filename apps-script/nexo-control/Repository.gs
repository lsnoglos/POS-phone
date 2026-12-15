// Internal commands. IDs for insertions are assigned here before creating dependent rows.
function insertControl_(table, fields) {
  return { table, id: Utilities.getUuid(), revision: 0, fields };
}

function reviseControl_(table, id, revision, fields) {
  if (!Number.isSafeInteger(revision) || revision < 1) throw new Error("Falta la revisión original");
  return { table, id, revision, fields };
}

function checkCommand_(schema, change, previous) {
  const { table, revision, fields } = change;
  if (!Object.prototype.hasOwnProperty.call(schema, table) ||
      ["ADMINISTRADORES", "AUDITORIA"].includes(table) || !fields || !Object.keys(fields).length) {
    throw new Error("Cambio no permitido");
  }
  if ((previous ? previous.revision : 0) !== revision) throw new Error("Conflicto de revisión en " + table);
  const immutable = ["id", "revision", "creado_en", "actualizado_en", "google_sub", "firebase_uid"];
  const movable = {
    NEGOCIOS: "vendedor_id", SUSCRIPCIONES: "plan_id", AUTORIZACIONES_FISCALES: "version_id",
  };
  for (const field of Object.keys(fields)) {
    if (!Object.prototype.hasOwnProperty.call(schema[table], field) || immutable.includes(field) ||
        (previous && (field.endsWith("_id") && movable[table] !== field ||
          field === "codigo" || field === "referencia_pos" || field === "huella_sha256"))) {
      throw new Error("Campo no editable en " + table);
    }
  }
  if (table === "VERSIONES" && (previous || fields.componente !== "catalogo") ||
      previous && (table === "PAGOS" || table === "COMISIONES" && Object.keys(fields).some(k => k !== "estado"))) {
    throw new Error("Registro protegido");
  }
  if (table === "MODULOS" && fields.estado_tecnico !== undefined &&
      (previous || fields.estado_tecnico !== "pendiente")) {
    throw new Error("La validación técnica requiere una entrega independiente");
  }
  if (table === "AUTORIZACIONES_FISCALES" && fields.estado === "verificada") {
    throw new Error("Verificación fiscal no disponible");
  }
}

function commitControl_(book, businessId, changes) {
  if (!Array.isArray(changes) || !changes.length) throw new Error("Cambio vacío");
  const now = new Date().toISOString();
  const tables = {};
  const byId = {};
  for (const [name, rows] of Object.entries(book.tables)) {
    tables[name] = rows.slice();
    byId[name] = new Map(rows.map((row, position) => [row.id, position]));
  }
  const touched = new Set();
  const edits = [];
  for (const change of changes) {
    const { table, id, fields } = change;
    if (!Object.prototype.hasOwnProperty.call(book.schema, table)) throw new Error("Tabla inválida");
    const key = table + "/" + id;
    if (touched.has(key)) throw new Error("Cambio repetido en el lote");
    touched.add(key);
    const position = byId[table].get(id);
    const previous = tables[table][position];
    if (previous && scopeOf_(table, previous) !== businessId) throw new Error("Negocio incorrecto");
    checkCommand_(book.schema, change, previous);
    const row = previous
      ? { ...previous, ...fields, revision: previous.revision + 1, actualizado_en: now }
      : record_(fields, now, id);
    for (const field of Object.keys(book.schema[table])) {
      if (row[field] === undefined) row[field] = null;
    }
    if (scopeOf_(table, row) !== businessId) throw new Error("Negocio incorrecto");
    if (previous) {
      tables[table][position] = row;
      edits.push({ table, position, row });
    } else {
      tables[table].push(row);
    }
    tables.AUDITORIA.push(record_({
      administrador_id: book.adminId, negocio_id: businessId, accion: previous ? "EDITAR" : "CREAR",
      tabla: table, registro_id: id, campos: Object.keys(fields).sort().join(","),
    }, now));
  }
  validateControl_(book.schema, tables);
  persistControl_(book, tables, edits);
  book.tables = tables;
}

// For private administration only. Do not expose provider subjects or unrelated users.
function businessRecords_(book, businessId) {
  const business = book.tables.NEGOCIOS.find(row => row.id === businessId);
  if (!business) throw new Error("Negocio inexistente");
  const result = { NEGOCIOS: [{ ...business }] };
  for (const [table, fields] of Object.entries(book.schema)) {
    if (fields.negocio_id) {
      result[table] = book.tables[table].filter(row => row.negocio_id === businessId).map(row => ({ ...row }));
    }
  }
  const members = new Set(result.MEMBRESIAS.map(row => row.usuario_id));
  result.USUARIOS = book.tables.USUARIOS.filter(row => members.has(row.id))
    .map(({ id, nombre, correo, estado, revision }) => ({ id, nombre, correo, estado, revision }));
  return result;
}
