import {publicEncrypt,privateDecrypt,constants,createPublicKey} from "node:crypto";
import {DatabaseSync,backup} from "node:sqlite";
import {mkdtempSync,readFileSync,rmSync,writeFileSync,linkSync} from "node:fs";
import {join,dirname} from "node:path";
import {dailyBackup,restore} from "./backup.mjs";

function options(key,business,version) {
  if(!business || !version) throw Error("Identificación incompleta");
  return {key,padding:constants.RSA_PKCS1_OAEP_PADDING,oaepHash:"sha256",
    oaepLabel:Buffer.from(JSON.stringify(["nexo-recovery",business,version]))};
}

// Recovery keys are independent from license keys. Never persist the secret in the backup.
export function wrapKey(publicPem,business,version,secret) {
  const key=createPublicKey(publicPem);
  if(key.asymmetricKeyType!=="rsa" || key.asymmetricKeyDetails.modulusLength<3072 || secret.length!==32)
    throw Error("Clave de recuperación inválida");
  return publicEncrypt(options(key,business,version),secret);
}
export function recoverKey(privateKey,business,version,wrapped) {
  const secret=privateDecrypt(options(privateKey,business,version),wrapped);
  if(secret.length!==32) throw Error("Clave inválida");
  return secret;
}

function validate(db,business) {
  if(db.prepare("PRAGMA integrity_check").get().integrity_check!=="ok") throw Error("SQLite dañado");
  const configs=db.prepare("SELECT data FROM demo_config").all();
  if(configs.length!==1) throw Error("Configuración inválida");
  const config=JSON.parse(configs[0].data);
  if(config.mode!=="demo" || config.business!==business) throw Error("Origen inválido");
  let expected=config.start;
  for(const row of db.prepare("SELECT * FROM demo_docs ORDER BY number").iterate()){
    const d=JSON.parse(row.body);
    if(row.number!==expected++ || d.number!==row.number || d.id!==row.id ||
       d.config.business!==business || row.number>config.end || d.input.request!==row.request ||
       !db.prepare("SELECT 1 FROM demo_events WHERE doc=? AND action=?").get(row.id,d.kind))
      throw Error("Historial incoherente");
  }
  return config;
}

export async function snapshot(path,dir,business,key,now) {
  const temp=mkdtempSync(join(dir,".snapshot-"));
  const copy=join(temp,"image.sqlite");
  try {
    const source=new DatabaseSync(path,{readOnly:true});
    try {await backup(source,copy);} finally {source.close();}
    const db=new DatabaseSync(copy,{readOnly:true});
    try {
      const config=validate(db,business);
      return dailyBackup(dir,{config,sqlite:readFileSync(copy).toString("base64")},key,now);
    } finally {db.close();}
  } finally {rmSync(temp,{recursive:true,force:true});}
}

export function restoreSeparate(bytes,destination,business,key) {
  const image=restore(bytes,business,key);
  const temp=mkdtempSync(join(dirname(destination),".restore-"));
  const copy=join(temp,"image.sqlite");
  try {
    writeFileSync(copy,Buffer.from(image.sqlite,"base64"),{flag:"wx",mode:0o600});
    const db=new DatabaseSync(copy,{readOnly:true});
    try {validate(db,business);} finally {db.close();}
    linkSync(copy,destination);
  } finally {rmSync(temp,{recursive:true,force:true});}
}
