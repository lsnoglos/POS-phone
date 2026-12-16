import {createHash,randomUUID} from "node:crypto";
import {scope} from "./backup.mjs";

const base="https://www.googleapis.com/drive/v3/files";
const mime="application/vnd.google-apps.folder";
const digest=bytes=>createHash("sha256").update(bytes).digest("hex");

// The host loads the binding from trusted storage after checking the owner's membership.
// The Google subject is independent from the NEXO login provider.
export function ownerDrive(db,binding,authorize,request=fetch) {
  const {business,googleSubject,user}=binding;
  if(!business || !googleSubject || !user || binding.role!=="owner") throw Error("Solo propietario");
  db.exec(`CREATE TABLE IF NOT EXISTS drive_ids(
    subject TEXT NOT NULL, path TEXT NOT NULL, remote TEXT NOT NULL, PRIMARY KEY(subject,path))`);
  async function call(url,method="GET",body,content="application/json") {
    const grant=await authorize();
    if(grant.subject!==googleSubject || grant.user!==user || grant.business!==business ||
      grant.scope!==scope || !grant.token) throw Object.assign(Error("Autorización requerida"),{status:401});
    const response=await request(url,{method,headers:{Authorization:"Bearer "+grant.token,"Content-Type":content},
      body,redirect:"error",signal:AbortSignal.timeout(30000)});
    if(!response.ok) {
      const failure=await response.json().catch(()=>({}));
      throw Object.assign(Error("Drive"),{status:response.status,code:failure.error?.errors?.[0]?.reason});
    }
    return response;
  }
  async function remoteId(path,recover=false) {
    const lookup=()=>db.prepare("SELECT remote FROM drive_ids WHERE subject=? AND path=?").get(googleSubject,path)?.remote;
    if(!lookup()) {
      const [parent,name]=JSON.parse(path);
      if(!/^[a-zA-Z0-9_ .-]+$/.test(name) || parent && !/^[\w-]+$/.test(parent)) throw Error("Ruta inválida");
      const filter="'"+(parent||"root")+"' in parents and trashed = false and name = '"+name+"'";
      const matches=await (await call(base+"?fields=nextPageToken,files(id)&q="+encodeURIComponent(filter))).json();
      if(matches.nextPageToken || matches.files.length>1) throw Error("Destino ambiguo");
      if(recover && !matches.files.length) throw Error("Copia ausente");
      const id=matches.files[0]?.id ?? (await (await call(base+"/generateIds?count=1&space=drive")).json()).ids[0];
      if(!/^[\w-]+$/.test(id)) throw Error("ID de Drive inválido");
      db.prepare("INSERT OR IGNORE INTO drive_ids VALUES(?,?,?)").run(googleSubject,path,id);
    }
    return lookup();
  }
  async function metadata(id) {
    try {
      return await (await call(base+"/"+encodeURIComponent(id)+"?fields=id,parents,name,trashed,mimeType,sha256Checksum")).json();
    } catch(e) { if(e.status!==404) throw e; return null; }
  }
  async function create(url,body,content) {
    try {await call(url,"POST",body,content);}
    catch(e) {if(e.status!==409) throw e;}
  }
  function verify(file,parent,name) {
    if(!file || file.trashed || file.name!==name || parent && !file.parents?.includes(parent))
      throw Error("Destino modificado");
  }
  async function folder(parent,name) {
    const id=await remoteId(JSON.stringify([parent,name]));
    let file=await metadata(id);
    if(!file) {
      await create(base,JSON.stringify({id,name,mimeType:mime,...(parent?{parents:[parent]}:{})}));
      file=await metadata(id);
    }
    verify(file,parent,name);
    if(file.mimeType!==mime) throw Error("No es carpeta");
    return id;
  }
  let backupFolder;
  return {
    ownerBusiness:business,
    async ensureFolders([root,store],children) {
      if(store!==business || root!=="NEXO_POS") throw Error("Origen inválido");
      const parent=await folder(await folder(null,root),store);
      const result={};
      for(const name of children) result[name]=await folder(parent,name);
      backupFolder=result.Respaldos;
      return result;
    },
    async createOnce(parent,local,bytes) {
      if(!parent || parent!==backupFolder || bytes.length>5000000) throw Error("Se requiere carga reanudable");
      const name=local+".nexo";
      const id=await remoteId(JSON.stringify([parent,name]));
      const boundary=randomUUID();
      const meta=JSON.stringify({id,name,parents:[parent]});
      const body=Buffer.concat([Buffer.from("--"+boundary+"\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n"+meta+
        "\r\n--"+boundary+"\r\nContent-Type: application/octet-stream\r\n\r\n"),bytes,Buffer.from("\r\n--"+boundary+"--\r\n")]);
      await create("https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart",body,"multipart/related; boundary="+boundary);
      const file=await metadata(id);
      verify(file,parent,name);
      if(file.sha256Checksum!==digest(bytes)) throw Error("Copia remota distinta");
    },
    async download(local) {
      if(!backupFolder) throw Error("Seleccione el negocio");
      const id=await remoteId(JSON.stringify([backupFolder,local+".nexo"]),true);
      const file=await metadata(id);
      verify(file,backupFolder,local+".nexo");
      const bytes=Buffer.from(await (await call(base+"/"+encodeURIComponent(id)+"?alt=media")).arrayBuffer());
      if(digest(bytes)!==file.sha256Checksum) throw Error("Copia remota distinta");
      return bytes;
    },
  };
}
