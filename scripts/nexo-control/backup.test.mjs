import test from "node:test";
import assert from "node:assert/strict";
import {mkdtempSync,readFileSync,rmSync} from "node:fs";
import {tmpdir} from "node:os";
import {dailyBackup,recoveryKey,restore,syncBackup} from "../../src/lib/nexo/staging/backup.mjs";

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
