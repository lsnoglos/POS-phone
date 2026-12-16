import {createCipheriv,createDecipheriv,randomBytes,randomUUID} from "node:crypto";
import {writeFileSync,readFileSync,existsSync,linkSync,unlinkSync} from "node:fs";
import {join} from "node:path";

export const scope="https://www.googleapis.com/auth/drive.file";
export const folders=["Respaldos","Facturas","Reportes","Inventario","Documentos fiscales","Exportaciones"];
export function recoveryKey() { return randomBytes(32); }

export function restore(bytes,business,key) {
  const {header,tag,data}=JSON.parse(bytes);
  if(header.business!==business || header.version!==1) throw Error("Origen inválido");
  const cipher=createDecipheriv("aes-256-gcm",key,Buffer.from(header.nonce,"base64"),{authTagLength:16});
  cipher.setAAD(Buffer.from(JSON.stringify(header)));
  cipher.setAuthTag(Buffer.from(tag,"base64"));
  const result=JSON.parse(Buffer.concat([cipher.update(Buffer.from(data,"base64")),cipher.final()]));
  if(result.config.business!==business) throw Error("Negocio inválido");
  return result;
}

export function dailyBackup(dir,snapshot,key,now=new Date()) {
  const business=snapshot.config.business;
  if(!/^[a-zA-Z0-9_-]{1,80}$/.test(business) || typeof business!=="string") throw Error("Negocio inválido");
  const day=new Date(now.getTime()-21600000).toISOString().slice(0,10);
  const path=join(dir,business+"-"+day+".nexo");
  if(!existsSync(path)) {
    const nonce=randomBytes(12);
    const header={version:1,business,day,id:randomUUID(),nonce:nonce.toString("base64")};
    const cipher=createCipheriv("aes-256-gcm",key,nonce);
    cipher.setAAD(Buffer.from(JSON.stringify(header)));
    const data=Buffer.concat([cipher.update(JSON.stringify(snapshot)),cipher.final()]).toString("base64");
    const bytes=JSON.stringify({header,tag:cipher.getAuthTag().toString("base64"),data});
    restore(bytes,business,key);
    const temp=path+"."+header.id;
    writeFileSync(temp,bytes,{mode:0o600,flag:"wx",flush:true});
    try {linkSync(temp,path);} catch(e){if(e.code!=="EEXIST") throw e;}
    finally {unlinkSync(temp);}
  }
  const bytes=readFileSync(path);
  restore(bytes,business,key);
  if(JSON.parse(bytes).header.day!==day) throw Error("Fecha inválida");
  return path;
}

// Drive port belongs to the owner. createOnce must reuse the same remote ID on retries.
export async function syncBackup(path,business,key,drive,sleep=ms=>new Promise(r=>setTimeout(r,ms))) {
  const bytes=readFileSync(path);
  restore(bytes,business,key);
  const {header}=JSON.parse(bytes);
  if(drive.ownerBusiness!==business) throw Error("Vínculo de almacenamiento inválido");
  for(let i=0;i<3;i++){
    try {
      const tree=await drive.ensureFolders(["NEXO_POS",business],folders);
      await drive.createOnce(tree.Respaldos,header.id,bytes);
      return "sincronizado";
    } catch(e) {
      if(e.status===401 || e.code==="invalid_grant") return "reautorizar";
      if(e.status===507 || e.code==="storageQuotaExceeded") return "sin espacio";
      if(e.status===403) return "acceso denegado";
      if(i<2) await sleep(500*2**i);
    }
  }
  return "pendiente local";
}
