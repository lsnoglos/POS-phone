// Called only inside a locked, authenticated administrative operation.
function issueLicense_(book, id, identity, fingerprint, platform) {
  const access = effectiveAccess_(book,id,identity);
  const {member,terms,modules,permissions} = access;
  if (!access.current || !permissions.length) throw new Error("Licencia denegada");
  const props = PropertiesService.getScriptProperties();
  const kid = props.getProperty("LICENSE_KID");
  const pem = props.getProperty("LICENSE_RSA_PRIVATE");
  if (!kid || !pem) throw new Error("Firma no configurada");
  const devices = book.tables.DISPOSITIVOS.filter(d => d.negocio_id === id);
  const active = devices.filter(d => d.estado === "activo")
    .sort((a,b) => a.creado_en.localeCompare(b.creado_en) || a.id.localeCompare(b.id));
  const existing = devices.find(d => d.huella_sha256 === fingerprint);
  const max = terms.condiciones.dispositivos;
  if (existing ? !active.slice(0,max).includes(existing) || existing.plataforma !== platform ||
      existing.membresia_id && existing.membresia_id !== member.id : active.length >= max)
    throw new Error("Dispositivo no autorizado");
  const registration = existing || insertControl_("DISPOSITIVOS", {
    negocio_id:id, membresia_id:null, huella_sha256:fingerprint, plataforma:platform, estado:"activo",
  });
  const issued = Date.now();
  const end = terms.estado === "prueba" ? terms.prueba_hasta : terms.vencimiento;
  const until = Date.parse(end + "T00:00:00-06:00") + 86400000;
  if (!(issued < until)) throw new Error("Contrato vencido");
  const policy = { role:member.rol, permissions, modules, limits:{...terms.condiciones,
    cajas_simultaneas:terms.tope_cajas_simultaneas}, status:terms.estado, until };
  const payload = JSON.stringify({ license:Utilities.getUuid(), business:id, user:member.usuario_id,
    membership:member.id, device:registration.id, fingerprint, platform, issued,
    expires:Math.min(issued + 7*86400000,until), renew:Math.min(issued + 86400000,until),
    version:inviteDigest_(JSON.stringify(policy)), kid, ...policy });
  const signature = Utilities.base64EncodeWebSafe(Utilities.computeRsaSha256Signature(payload,pem));
  if (!existing) commitControl_(book,id,[registration]);
  return { kid,payload,signature };
}
