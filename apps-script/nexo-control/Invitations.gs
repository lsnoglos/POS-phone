// Internal only. Caller must hold Control lock and supply a server-verified subject.
function subjectUser_(book, identity) {
  const key = identity.provider === "google" ? "google_sub" :
    identity.provider === "firebase" ? "firebase_uid" : null;
  const user = key && identity.subject && book.tables.USUARIOS.find(u => u[key] === identity.subject);
  if (!user || user.estado !== "activo") throw new Error("Identidad no vinculada");
  return user;
}

function teamOwner_(book, id, identity) {
  const owner = subjectUser_(book, identity);
  const terms = teamTerms_(book, id);
  if (!terms.funciones.EMPLEADOS.habilitado || !book.tables.MEMBRESIAS.some(m =>
      m.negocio_id === id && m.usuario_id === owner.id && m.rol === "owner" && m.estado === "activo"))
    throw new Error("Equipo no autorizado");
  return terms;
}

function inviteDigest_(token) {
  return Utilities.base64EncodeWebSafe(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, token));
}

function inviteEmployee_(book, id, identity, userId, role, permissions) {
  const terms = teamOwner_(book, id, identity);
  checkDelegation_(terms, permissions);
  const target = book.tables.USUARIOS.find(u => u.id === userId && u.estado === "activo");
  const previous = book.tables.MEMBRESIAS.find(m => m.negocio_id === id && m.usuario_id === userId);
  if (!target || role === "owner" || terms.usuarios_ocupados >= terms.condiciones.usuarios ||
      previous && previous.estado !== "invitado")
    throw new Error("Invitación no permitida");
  const change = previous ? reviseControl_("MEMBRESIAS",previous.id,previous.revision,
    {rol:role,permisos:permissions}) : insertControl_("MEMBRESIAS", { negocio_id:id, usuario_id:userId,
    rol:role, permisos:permissions, estado:"invitado" });
  const token = Utilities.getUuid() + Utilities.getUuid();
  const expires = Date.now() + 48 * 3600000;
  const props = PropertiesService.getScriptProperties();
  const key = "invite." + change.id;
  const prior = props.getProperty(key);
  const revision = change.revision + 1;
  props.setProperty(key, JSON.stringify({ digest:inviteDigest_(token), expires, revision }));
  try {
    commitControl_(book, id, [change]);
  } catch (error) {
    if (prior) props.setProperty(key,prior);
    else props.deleteProperty(key);
    throw error;
  }
  return { membership:change.id, token, expires };
}

function acceptEmployee_(book, id, identity, membership, token) {
  const user = subjectUser_(book, identity);
  const m = book.tables.MEMBRESIAS.find(row => row.id === membership && row.negocio_id === id &&
    row.usuario_id === user.id && row.estado === "invitado");
  const props = PropertiesService.getScriptProperties();
  const key = "invite." + membership;
  const entry = m && JSON.parse(props.getProperty(key) || "null");
  if (!entry || entry.revision !== m.revision || !(entry.expires > Date.now()) || typeof token !== "string" ||
      entry.digest !== inviteDigest_(token)) throw new Error("Invitación inválida");
  const terms = teamTerms_(book, id);
  if (!terms.funciones.EMPLEADOS.habilitado || terms.usuarios_ocupados >= terms.condiciones.usuarios)
    throw new Error("Alta no autorizada");
  checkDelegation_(terms, m.permisos);
  // The state transition is the replay guard even if property cleanup fails.
  commitControl_(book, id, [reviseControl_("MEMBRESIAS", m.id, m.revision, { estado:"activo" })]);
  props.deleteProperty(key);
}
