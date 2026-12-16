const algorithm = {name:"RSASSA-PKCS1-v1_5",hash:"SHA-256"};
export async function verifyLicense(envelope, keys, expected, clock, now = Date.now()) {
  const {kid,payload,signature} = envelope;
  const key = keys.get(kid);
  if (!key || key.type !== "public" || key.algorithm.hash.name !== "SHA-256" ||
      key.algorithm.modulusLength < 2048 || !/^[\w-]+={0,2}$/.test(signature))
    throw Error("Clave o firma inválida");
  const bytes = Uint8Array.from(atob(signature.replaceAll("-","+").replaceAll("_","/")), c=>c.charCodeAt(0));
  if (!await crypto.subtle.verify(algorithm,key,bytes,new TextEncoder().encode(payload)))
    throw Error("Firma inválida");
  const p = JSON.parse(payload);
  for (const field of ["business","user","membership","device","fingerprint","platform"]) {
    if (!expected[field] || p[field] !== expected[field]) throw Error("Vínculo inválido");
  }
  if (![now,clock.last,clock.issued,p.issued,p.expires,p.until].every(Number.isSafeInteger) ||
      now < clock.last || p.issued < clock.issued || now < p.issued || now >= p.expires ||
      p.expires > Math.min(p.until,p.issued+604800000) || p.kid !== kid ||
      !["activa","prueba"].includes(p.status)) throw Error("Reloj o vigencia inválidos");
  return {claims:p,clock:{last:now,issued:p.issued},renew:now>=p.renew};
}
