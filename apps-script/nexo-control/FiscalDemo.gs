// Private projection of administrative evidence. The form cannot supply a status.
function fiscalDemo_(book, id, identity, branch, draft) {
  const access = effectiveAccess_(book,id,identity);
  const module = access.terms.funciones.NEXO_FISCAL;
  const validated = book.tables.MODULOS.some(m=>m.codigo==="NEXO_FISCAL" && m.estado_tecnico==="validado");
  const grants = roleGrants_(access.member);
  if (!access.current || !module.contratado || !validated || !grants.includes("fiscal.read"))
    throw new Error("Fiscal restringido");
  const fields = ["regimen","razon","comercial","ruc","direccion","telefono","sucursal","autorizacion",
    "fecha","inicio","serie","desde","hasta","inicial","version","formato","impuestos","tratamientos"];
  const editable = grants.includes("fiscal.configure");
  if (draft) {
    if (!editable) throw new Error("Solo consulta");
    requireFields_(draft,fields);
    if (draft.sucursal !== branch || Object.values(draft).some(v=>typeof v!=="string" || v.length>256))
      throw new Error("Configuración inválida");
  }
  const records = book.tables.AUTORIZACIONES_FISCALES.filter(r=>r.negocio_id===id && r.sucursal===branch);
  const record = records.length===1 ? records[0] : null;
  const complete = !!draft && fields.every(k=>draft[k] && draft[k].trim()) &&
    ["general","cuota_fija"].includes(draft.regimen) && validDate_(draft.fecha,false) &&
    validDate_(draft.inicio,false) && ["desde","hasta","inicial"].every(k=>/^[1-9]\d{0,11}$/.test(draft[k])) &&
    +draft.desde<=+draft.inicial && +draft.inicial<=+draft.hasta;
  return { business:id, user:access.member.usuario_id, branch, editable, contracted:true, available:true,
    permissions:grants.filter(p=>p.startsWith("fiscal.")), complete, demo:true, real:false,
    values:draft || null,
    dossier:record ? { id:record.id, status:record.estado, number:record.numero, date:record.fecha } : null };
}
