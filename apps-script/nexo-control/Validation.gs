// Every check runs on stored data and on the candidate state before a write.
function validDate_(value, instant) {
  if (typeof value !== "string" || (!instant && !/^\d{4}-\d{2}-\d{2}$/.test(value))) return false;
  const time = instant ? value : value + "T00:00:00.000Z";
  const date = new Date(time);
  return Number.isFinite(date.getTime()) && date.toISOString() === time;
}

function validPermissions_(value) {
  const allowed = [
    "sell", "refund", "products", "stock", "customers", "credit", "purchases",
    "expenses", "cash", "accounting", "settings", "team", "reports",
    "fiscal.configure", "fiscal.issue", "fiscal.reports", "fiscal.void",
  ];
  if (typeof value !== "string" || value.length > 600) return false;
  try {
    const list = JSON.parse(value);
    return Array.isArray(list) && list.every(key => allowed.includes(key)) &&
      new Set(list).size === list.length;
  } catch {
    return false;
  }
}

function validField_(type, value) {
  if (Array.isArray(type)) return type.includes(value);
  if (type.startsWith("?")) return value === null || validField_(type.slice(1), value);
  if (type.startsWith("@")) return validField_("uuid", value);
  const integer = Number.isSafeInteger(value) && value <= 99999999999999;
  const text = typeof value === "string" && value.trim() === value &&
    value.length > 0 && value.length <= 254 && !/[\x00-\x1F\x7F]/.test(value);
  switch (type) {
    case "uuid": return text && /^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/.test(value);
    case "text": return text;
    case "subject": return text && !/\s/.test(value) && value.length <= 128;
    case "email": return text && value === value.toLowerCase() && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
    case "code": return text && /^[A-Z][A-Z0-9_]{0,63}$/.test(value);
    case "boolean": return typeof value === "boolean";
    case "amount": return integer && value >= 0;
    case "positive": return integer && value > 0;
    case "bps": return integer && value >= 0 && value <= 10000;
    case "date": return validDate_(value, false);
    case "instant": return validDate_(value, true);
    case "digest": return text && /^[a-f0-9]{64}$/.test(value);
    case "permissions": return validPermissions_(value);
    default: return false;
  }
}

function scopeOf_(table, row) {
  return table === "NEGOCIOS" ? row.id : row.negocio_id || null;
}

function validateControl_(schema, tables) {
  const index = {};
  for (const table of Object.keys(schema)) {
    index[table] = new Map();
    for (const row of tables[table]) {
      for (const [field, type] of Object.entries(schema[table])) {
        if (!validField_(type, row[field])) throw new Error("Dato inválido en " + table + "." + field);
      }
      if (index[table].has(row.id)) throw new Error("ID duplicado en " + table);
      if (row.actualizado_en < row.creado_en) throw new Error("Revisión anterior a la creación");
      index[table].set(row.id, row);
    }
  }

  for (const [table, fields] of Object.entries(schema)) {
    for (const [name, type] of Object.entries(fields)) {
      if (typeof type !== "string" || !/^\??@/.test(type)) continue;
      const target = type.split("@")[1];
      for (const row of tables[table]) {
        if (row[name] === null) continue;
        const ref = index[target].get(row[name]);
        if (!ref) throw new Error("Referencia inexistente en " + table + "." + name);
        const scope = scopeOf_(target, ref);
        if (scope && scope !== scopeOf_(table, row)) throw new Error("Referencia entre negocios en " + table);
      }
    }
  }

  const unique = (table, ...fields) => {
    const keys = new Set();
    for (const row of tables[table]) {
      const values = fields.map(name => row[name]);
      if (values.includes(null)) continue;
      const key = JSON.stringify(values);
      if (keys.has(key)) throw new Error("Clave duplicada en " + table + "." + fields.join("+"));
      keys.add(key);
    }
  };
  unique("NEGOCIOS", "referencia_pos");
  unique("USUARIOS", "google_sub");
  unique("USUARIOS", "firebase_uid");
  unique("MEMBRESIAS", "negocio_id", "usuario_id");
  unique("PLANES", "codigo");
  unique("MODULOS", "codigo");
  unique("PLAN_MODULOS", "plan_id", "modulo_id");
  unique("NEGOCIO_MODULOS", "negocio_id", "modulo_id");
  unique("SUSCRIPCIONES", "negocio_id");
  unique("DISPOSITIVOS", "negocio_id", "huella_sha256");
  unique("PAGOS", "negocio_id", "referencia");
  unique("VENDEDORES", "usuario_id");
  unique("COMISIONES", "pago_id", "vendedor_id");
  unique("AUTORIZACIONES_FISCALES", "negocio_id", "sucursal", "numero");
  unique("VERSIONES", "componente", "version");

  const owners = new Set();
  for (const m of tables.MEMBRESIAS) {
    const isOwner = index.NEGOCIOS.get(m.negocio_id).propietario_id === m.usuario_id;
    if (isOwner !== (m.rol === "owner") || (isOwner && (m.estado !== "activo" || m.permisos !== null))) {
      throw new Error("Membresía de propietario inválida");
    }
    if (m.rol === "custom" && m.permisos === null) throw new Error("Faltan permisos personalizados");
    if (isOwner) owners.add(m.negocio_id);
  }
  if (owners.size !== tables.NEGOCIOS.length || tables.SUSCRIPCIONES.length !== tables.NEGOCIOS.length) {
    throw new Error("Cada negocio requiere propietario y suscripción");
  }
  for (const s of tables.SUSCRIPCIONES) {
    if (s.inicio > s.vencimiento || (s.estado === "prueba" && !s.prueba_hasta) ||
        (s.prueba_hasta && (s.prueba_hasta < s.inicio || s.prueba_hasta > s.vencimiento))) {
      throw new Error("Período de suscripción inválido");
    }
  }
  for (const commission of tables.COMISIONES) {
    const payment = index.PAGOS.get(commission.pago_id);
    if (commission.monto_centavos !== commissionCents_(payment.monto_centavos, commission.comision_pb)) {
      throw new Error("La comisión no corresponde al pago y a la tasa registrada");
    }
  }
  for (const a of tables.AUTORIZACIONES_FISCALES) {
    if ((a.version_id && index.VERSIONES.get(a.version_id).componente !== "fiscal") ||
        (a.estado === "verificada" && (!a.numero || !a.fecha || !a.version_id))) {
      throw new Error("Autorización fiscal incompleta o incompatible");
    }
  }
  for (const event of tables.AUDITORIA) {
    const target = index[event.tabla] && index[event.tabla].get(event.registro_id);
    if (!target || event.tabla === "AUDITORIA" || scopeOf_(event.tabla, target) !== event.negocio_id) {
      throw new Error("Referencia de auditoría inválida");
    }
  }
  if (!tables.AUDITORIA.some(event => event.accion === "INICIALIZAR" && event.tabla === "VERSIONES")) {
    throw new Error("Falta la auditoría de instalación");
  }
}
