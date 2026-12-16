// Reversible UUID encoding. Never presented as a GS1 number.
export function internalCode(id: string) {
  if (!/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(id)) throw Error("ID inválido");
  const bytes=id.replaceAll("-","").match(/../g)!;
  return "NX:"+btoa(bytes.map(pair=>String.fromCharCode(parseInt(pair,16))).join(""))
    .replaceAll("+","-").replaceAll("/","_").replaceAll("=","");
}

export function decodeInternal(code: string) {
  if (!/^NX:[\w-]{22}$/.test(code)) return null;
  const hex=Array.from(atob(code.slice(3).replaceAll("-","+").replaceAll("_","/")),
    ch=>ch.charCodeAt(0).toString(16).padStart(2,"0")).join("");
  const id=hex.replace(/^(.{8})(.{4})(.{4})(.{4})(.+)$/,"$1-$2-$3-$4-$5");
  return internalCode(id)===code?id:null;
}
