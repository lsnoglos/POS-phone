// Administrative projection, never a license. Dates are inclusive in Nicaragua.
function contractStatus_(business, plan, sub, day) {
  if (business.estado !== "activo" || plan.estado !== "activo" || sub.estado === "suspendida") {
    return "suspendida";
  }
  if (sub.estado === "vencida" || day > sub.vencimiento ||
      (sub.estado === "prueba" && day > sub.prueba_hasta)) return "vencida";
  if (day < sub.inicio) return "pendiente";
  return sub.estado;
}

function businessMatrix_(tables, day) {
  const plans = new Map(tables.PLANES.map(p => [p.id, p]));
  const subscriptions = new Map(tables.SUSCRIPCIONES.map(s => [s.negocio_id, s]));
  const assigned = new Map(tables.PLAN_MODULOS.map(a => [a.plan_id + "/" + a.modulo_id, a.contratado]));
  const overrides = new Map(tables.NEGOCIO_MODULOS.map(a => [a.negocio_id + "/" + a.modulo_id, a]));
  const occupied = new Map();
  for (const m of tables.MEMBRESIAS) {
    if (m.estado === "activo") occupied.set(m.negocio_id, (occupied.get(m.negocio_id) || 0) + 1);
  }
  const columns = tables.MODULOS.map(m => ({
    id: m.id, codigo: m.codigo, nombre: m.nombre, estado_tecnico: m.estado_tecnico,
  }));
  const rows = tables.NEGOCIOS.map(business => {
    const sub = subscriptions.get(business.id);
    const plan = plans.get(sub.plan_id);
    const status = contractStatus_(business, plan, sub, day);
    const current = status === "activa" || status === "prueba";
    const terms = {};
    for (const field of ["mensual_centavos", "usuarios", "cajas", "dispositivos", "sucursales"]) {
      terms[field] = sub[field] === null ? plan[field] : sub[field];
    }
    const users = occupied.get(business.id);
    const functions = {};
    for (const module of columns) {
      const override = overrides.get(business.id + "/" + module.id);
      const setting = override ? override.ajuste : "heredar";
      const included = assigned.get(plan.id + "/" + module.id) === true;
      const contracted = setting === "heredar" ? included : setting === "incluir";
      const available = module.estado_tecnico === "validado" && module.codigo !== "NEXO_FISCAL";
      functions[module.codigo] = {
        revision: override ? override.revision : 0, ajuste: setting, en_plan: included,
        contratado: contracted, disponible: available, habilitado: contracted && available && current,
      };
    }
    return {
      negocio_id: business.id, nombre: business.nombre, revision: business.revision,
      plan_id: plan.id, plan: plan.nombre, suscripcion_id: sub.id, revision_suscripcion: sub.revision,
      estado: status, vencimiento: sub.vencimiento, prueba_hasta: sub.prueba_hasta,
      condiciones: terms, usuarios_ocupados: users, requiere_seleccion: users > terms.usuarios,
      tope_cajas_simultaneas: current ? 1 : 0, funciones: functions,
    };
  });
  return { fecha: day, columnas: columns, filas: rows };
}

function obtenerMatrizControl() {
  return withControl_(false, book =>
    businessMatrix_(book.tables, Utilities.formatDate(new Date(), "America/Managua", "yyyy-MM-dd"))
  );
}
