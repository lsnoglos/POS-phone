import test from "node:test";
import assert from "node:assert/strict";
import {mkdtempSync,readFileSync,rmSync} from "node:fs";
import {tmpdir} from "node:os";
import {dailyBackup,recoveryKey,restore,syncBackup} from "../../laboratorio/backup.mjs";

test("copia diaria autenticada, recuperación, origen, reintentos y conservación local",async t=>{
  const dir=mkdtempSync(tmpdir()+"/nexo-");
  t.after(()=>rmSync(dir,{recursive:true}));
  const key=recoveryKey(),snapshot={config:{business:"A"},documents:["privado"]};
  const path=dailyBackup(dir,snapshot,key);
  assert.equal(dailyBackup(dir,{...snapshot,documents:[]},key),path);
  const bytes=readFileSync(path);
  assert.ok(!bytes.includes("privado"));
  assert.deepEqual(restore(bytes,"A",key),snapshot);
  assert.throws(()=>restore(bytes,"B",key));
  assert.throws(()=>restore(bytes,"A",recoveryKey()));
  const changed=JSON.parse(bytes);
  changed.header.day="2000-01-01";
  assert.throws(()=>restore(JSON.stringify(changed),"A",key));
  let tries=0;
  const sync=createOnce=>syncBackup(path,"A",key,{ownerBusiness:"A",ensureFolders:async()=>({Respaldos:"dir"}),createOnce},async()=>{});
  assert.equal(await sync(()=>{tries++;throw Error()}),"pendiente local");
  assert.equal(tries,3);
  assert.equal(await sync(()=>{throw {status:401}}),"reautorizar");
  assert.equal(await sync(()=>{throw {code:"storageQuotaExceeded"}}),"sin espacio");
  assert.equal(await sync(()=>{}),"sincronizado");
  assert.deepEqual(readFileSync(path),bytes);
});

import {DatabaseSync} from "node:sqlite";
import {createHash} from "node:crypto";
import {scope,folders} from "../../laboratorio/backup.mjs";
import {ownerDrive} from "../../laboratorio/drive.mjs";

test("Drive HTTP simulado crea rutas, reintenta con el mismo ID y valida descarga",async()=>{
  const db=new DatabaseSync(":memory:");
  const binding={business:"A",user:"a",googleSubject:"g",role:"owner"};
  const grant={business:"A",user:"a",subject:"g",scope,token:"test"};
  let count=0;
  const files=new Map();
  const bytes=Buffer.from("encrypted");
  const http=async (url,options)=>{
    assert.equal(options.headers.Authorization,"Bearer test");
    if(url.includes("fields=nextPageToken")) {
      const query=new URL(url).searchParams.get("q");
      const matches=[...files.values()].filter(f=>query.includes("'"+f.name+"'") &&
        query.includes("'"+(f.parents?.[0]??"root")+"'"));
      return Response.json({files:matches});
    }
    if(url.includes("generateIds")) return Response.json({ids:["file"+(++count)]});
    if(url.endsWith("?alt=media")) return new Response(bytes);
    if(options.method==="GET") {
      const file=files.get(url.split("?")[0].split("/").at(-1));
      return file ? Response.json(file):Response.json({},{status:404});
    }
    const data=JSON.parse(typeof options.body==="string"?options.body:options.body.toString().split("\r\n")[3]);
    if(files.has(data.id)) return Response.json({},{status:409});
    files.set(data.id,{...data,sha256Checksum:createHash("sha256").update(bytes).digest("hex")});
    return Response.json(data);
  };
  const drive=ownerDrive(db,binding,async()=>grant,http);
  const tree=await drive.ensureFolders(["NEXO_POS","A"],folders);
  await drive.createOnce(tree.Respaldos,"local",bytes);
  await drive.createOnce(tree.Respaldos,"local",bytes);
  assert.equal(files.size,9);
  assert.deepEqual(await drive.download("local"),bytes);
  await assert.rejects(drive.createOnce(tree.Respaldos,"local",Buffer.from("other")),/distinta/);
  db.exec("DELETE FROM drive_ids");
  const recovered=ownerDrive(db,binding,async()=>grant,http);
  await recovered.ensureFolders(["NEXO_POS","A"],folders);
  assert.deepEqual(await recovered.download("local"),bytes);
  await assert.rejects(recovered.download("missing"),/ausente/);
  assert.equal(count,9);
  grant.subject="other";
  await assert.rejects(drive.download("local"),/Autorización/);
  db.close();
});
