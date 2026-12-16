function permissionModules_() {
  return {
    sell:"VENTAS", refund:"VENTAS", products:"INVENTARIO", stock:"INVENTARIO",
    customers:"CLIENTES", credit:"FIADOS", purchases:"COMPRAS", expenses:"GASTOS",
    cash:"CAJA", accounting:"CONTABILIDAD", settings:"VENTAS", team:"EMPLEADOS",
    reports:"REPORTES_BASICOS", "fiscal.read":"NEXO_FISCAL", "fiscal.configure":"NEXO_FISCAL",
    "fiscal.issue":"NEXO_FISCAL", "fiscal.reports":"NEXO_FISCAL", "fiscal.void":"NEXO_FISCAL",
    "fiscal.credit":"NEXO_FISCAL", "fiscal.export":"NEXO_FISCAL",
  };
}

function roleGrants_(m) {
  if (m.permisos !== null) return JSON.parse(m.permisos);
  const roles = {
    owner:Object.keys(permissionModules_()),
    admin:["sell","refund","products","stock","customers","credit","purchases","expenses","cash","reports","settings"],
    cashier:["sell","cash"], inventory:["products","stock","purchases"],
    accountant:["accounting","expenses","reports"], supervisor:["sell","refund","cash","reports"],
    custom:[],
  };
  return roles[m.rol] || [];
}

function seated_(book, terms) {
  return book.tables.MEMBRESIAS.filter(m => m.negocio_id === terms.negocio_id && m.estado === "activo")
    .sort((a,b) => Number(b.rol === "owner") - Number(a.rol === "owner") ||
      a.creado_en.localeCompare(b.creado_en) || a.id.localeCompare(b.id))
    .slice(0, terms.condiciones.usuarios);
}

function effectiveAccess_(book, id, identity) {
  const user = subjectUser_(book, identity);
  const terms = teamTerms_(book, id);
  const member = seated_(book, terms).find(m => m.usuario_id === user.id);
  if (!member) throw new Error("Sin membresía o cupo");
  const owner = member.rol === "owner";
  const current = ["activa","prueba"].includes(terms.estado) &&
    (owner || terms.funciones.EMPLEADOS.habilitado);
  const modules = permissionModules_();
  const permissions = roleGrants_(member).filter(p => current &&
    (owner || p !== "team") && !p.startsWith("fiscal.") && terms.funciones[modules[p]].habilitado);
  return { member, terms, current, permissions, history:owner,
    modules:[...new Set(permissions.map(p => modules[p]))] };
}

function selectTeam_(book, id, identity, keep) {
  const terms = teamOwner_(book, id, identity);
  const staff = book.tables.MEMBRESIAS.filter(m => m.negocio_id === id && m.rol !== "owner" && m.estado === "activo");
  if (!Array.isArray(keep) || keep.length >= terms.condiciones.usuarios ||
      new Set(keep).size !== keep.length || keep.some(k => !staff.some(m => m.id === k)))
    throw new Error("Selección inválida");
  const changes = staff.filter(m => !keep.includes(m.id))
    .map(m => reviseControl_("MEMBRESIAS",m.id,m.revision,{estado:"suspendido"}));
  if (changes.length) commitControl_(book,id,changes);
}

function checkDelegation_(terms, permissions) {
  if (permissions === null) return;
  if (!validPermissions_(permissions) || JSON.parse(permissions).some(p =>
      p === "team" || !terms.funciones[permissionModules_()[p]].contratado))
    throw new Error("Permisos no delegables");
}

function manageEmployee_(book, id, identity, userId, revision, fields) {
  const terms = teamOwner_(book, id, identity);
  requireFields_(fields, ["rol","estado","permisos"]);
  if (!revision || !book.tables.MEMBRESIAS.some(m => m.negocio_id === id && m.usuario_id === userId) ||
      fields.estado === "revocado") throw new Error("Operación no permitida");
  if ("permisos" in fields) checkDelegation_(terms,fields.permisos);
  return saveEmployee_(book,id,userId,revision,fields);
}

function ownerTeam_(book, id, identity) {
  const terms = teamOwner_(book,id,identity);
  const seats = seated_(book,terms);
  return book.tables.MEMBRESIAS.filter(m => m.negocio_id === id && m.estado !== "revocado")
    .map(m => ({ id:m.id, usuario_id:m.usuario_id, nombre:book.tables.USUARIOS.find(u=>u.id===m.usuario_id).nombre,
      rol:m.rol, permisos:m.permisos, estado:m.estado, revision:m.revision, con_cupo:seats.includes(m) }));
}

function requestSeats_(book, id, identity, total) {
  const access = effectiveAccess_(book,id,identity);
  if (!access.current || access.member.rol !== "owner") throw new Error("Solo propietario");
  const terms = access.terms;
  if (!Number.isSafeInteger(total) || total <= terms.condiciones.usuarios) throw new Error("Cantidad inválida");
  PropertiesService.getScriptProperties().setProperty("seats."+id,
    JSON.stringify({ total, fecha:new Date().toISOString() }));
}

// Narrow scope for the data service. Never accepts a business from an export payload.
function ownerHistoryScope_(book, id, identity, action) {
  const access = effectiveAccess_(book,id,identity);
  if (!access.history || !["history.read","history.export"].includes(action))
    throw new Error("Historial restringido");
  return { negocio_id:access.member.negocio_id, usuario_id:access.member.usuario_id, action };
}
