import test from "node:test";
import assert from "node:assert/strict";
import {DatabaseSync} from "node:sqlite";
import {mkdtempSync,rmSync} from "node:fs";
import {tmpdir} from "node:os";
import {openDemo,price,watermark} from "../../laboratorio/fiscal/engine.mjs";
const config={mode:"demo",business:"test",name:"Tienda ficticia",branch:"A",series:"D",station:"local",
  start:7,end:10,version:"demo",regime:"general"};
const item={name:"Ejemplo",product:"p",unit:1150,milli:1000,tax:"gravado",bps:1500,included:true,discount:0};
const sale={mode:"demo",request:"uno",kind:"contado",customer:"Ficticio",user:"test",currency:"NIO",rateMicros:1000000,lines:[item]};

test("enteros, descuento, fracción, mitades, exención y cuota fija",()=>{
  assert.equal(price(item,"general").vat,150);
  assert.equal(price({...item,unit:1010,discount:10,included:false},"general").total,1150);
  assert.equal(price({...item,unit:1,milli:500},"general").gross,1);
  assert.throws(()=>price(item,"cuota_fija"));
  for(const tax of ["exento","exonerado"])
    assert.equal(price({...item,tax,bps:0},"cuota_fija").vat,0);
  assert.throws(()=>price({...item,discount:1200},"general"));
});

test("SQLite bloquea emisión real, modificaciones, duplicados y escritor concurrente",t=>{
  const dir=mkdtempSync(tmpdir()+"/nexo-");
  const path=dir+"/demo.db";
  const db=openDemo(path,config), second=openDemo(path,config);
  const raw=new DatabaseSync(path);
  t.after(()=>{raw.close();db.close();second.close();rmSync(dir,{recursive:true});});
  assert.throws(()=>openDemo(path,{...config,station:"otra"}));
  assert.throws(()=>db.issue({...sale,mode:"real"}));
  assert.throws(()=>db.issue({...sale,number:2}));
  const sample=structuredClone(sale);
  const first=db.issue(sample);
  sample.lines[0].unit=0;
  assert.equal(first.watermark,watermark);
  assert.equal(db.read(first.id).lines[0].unit,1150);
  assert.equal(second.issue(sale).id,first.id);
  assert.throws(()=>second.issue(sample));
  assert.equal(second.issue({...sale,request:"dos"}).number,8);
  for(const sql of ["DELETE FROM demo_docs","UPDATE demo_docs SET number=4"]) assert.throws(()=>raw.exec(sql),/Inmutable/);
  raw.exec("BEGIN IMMEDIATE");
  assert.throws(()=>db.issue({...sale,request:"tres"}),/locked/);
  raw.exec("ROLLBACK");
  assert.equal(db.issue({...sale,request:"tres"}).number,9);
});

test("anulación, devolución y nota total conservan original y motivo",()=>{
  for(const kind of ["anulacion","nota_credito","devolucion"]) {
    const db=openDemo(":memory:",config);
    const original=db.issue(sale);
    const {lines,...base}=sale;
    const request={...base,request:"dos",kind,original:original.id};
    assert.throws(()=>db.issue(request));
    db.issue({...request,reason:"error de prueba"});
    assert.throws(()=>db.issue({...request,request:"tres",reason:"otro"}));
    assert.deepEqual(db.read(original.id),original);
    db.close();
  }
});

import {execFileSync} from "node:child_process";
test("PDF multipágina de 58, 80, carta y preimpreso de prueba",()=>{
  const db=openDemo(":memory:",config);
  const doc=db.issue({...sale,lines:Array.from({length:75},(_,n)=>({...item,name:"Prueba extensa ".repeat(5)+n,discount:10}))});
  db.close();
  for(const [paper,width] of [["58",164],["80",227],["carta",612],["preimpreso",612]]) {
    const input=JSON.stringify({doc,options:{paper,copy:true}});
    const pdf=execFileSync("python3",["laboratorio/fiscal/print.py"],{input});
    const info=execFileSync("pdfinfo",["-"],{input:pdf,encoding:"utf8"});
    assert.equal(Math.round(Number(info.match(/Page size:\s+([\d.]+)/)[1])),width);
    const text=execFileSync("pdftotext",["-","-"],{input:pdf,encoding:"utf8"});
    assert.ok(text.includes("REIMPRESIÓN"));
    assert.ok(text.includes("TOTAL"));
    assert.ok(text.split("\f").filter(s=>s.trim()).every(s=>s.includes(watermark)));
  }
});

test("reportes separados por moneda, período, sucursal, auditoría y copia",()=>{
  const db=openDemo(":memory:",config);
  const first=db.issue(sale);
  db.issue({...sale,request:"dos",currency:"USD"});
  db.issue({...sale,request:"tres",kind:"contingencia"});
  const {lines,...base}=sale;
  db.issue({...base,request:"cuatro",kind:"nota_credito",original:first.id,reason:"prueba"});
  assert.ok(db.reprint(first.id,"auditor").options.copy);
  const report=db.report("2000-01-01","2099-12-31","A");
  assert.equal(report.notes.length,1);
  assert.equal(report.manual.length,1);
  assert.equal(report.currencies.NIO.total,0);
  assert.equal(report.currencies.USD.vat,150);
  assert.equal(db.report("2000-01-01","2099-12-31","B").numbers.length,0);
  assert.equal(db.report("2000-01-01","2001-01-01","A").numbers.length,0);
  assert.equal(JSON.parse(db.exportJSON()).events.at(-1).action,"solicitud_reimpresion");
  db.close();
});

import {generateKeyPairSync} from "node:crypto";
import {readFileSync} from "node:fs";
import {wrapKey,recoverKey,snapshot,restoreSeparate} from "../../laboratorio/recovery.mjs";
import {recoveryKey} from "../../laboratorio/backup.mjs";

test("recuperación RSA-OAEP y restauración SQLite sin reemplazar originales",async t=>{
  const dir=mkdtempSync(tmpdir()+"/restore-");
  t.after(()=>rmSync(dir,{recursive:true}));
  const {privateKey,publicKey}=generateKeyPairSync("rsa",{modulusLength:3072});
  const key=recoveryKey();
  const wrapped=wrapKey(publicKey.export({type:"spki",format:"pem"}),"test","v1",key);
  assert.throws(()=>recoverKey(privateKey,"other","v1",wrapped));
  const db=openDemo(dir+"/source.sqlite",config);
  const doc=db.issue(sale);
  db.reprint(doc.id,"demo");
  const expected=db.exportJSON();
  const path=await snapshot(dir+"/source.sqlite",dir,"test",key);
  db.close();
  const recovered=recoverKey(privateKey,"test","v1",wrapped);
  const bytes=readFileSync(path);
  const copy=dir+"/copy.sqlite";
  restoreSeparate(bytes,copy,"test",recovered);
  assert.throws(()=>restoreSeparate(bytes,copy,"test",recovered),/EEXIST/);
  const reopened=openDemo(copy,config);
  assert.equal(reopened.exportJSON(),expected);
  reopened.close();
});

import {dailyWorker} from "../../laboratorio/daily.mjs";
test("respaldo diario por fecha local, reanudación, rotación y ejecución concurrente",async t=>{
  const dir=mkdtempSync(tmpdir()+"/daily-");
  const jobs=new DatabaseSync(":memory:");
  const source=dir+"/source.sqlite";
  const db=openDemo(source,config);
  t.after(()=>{jobs.close();db.close();rmSync(dir,{recursive:true});});
  db.issue(sale);
  const keys=[{id:"one",secret:recoveryKey()},{id:"two",secret:recoveryKey()}];
  let index=0,offline=true;
  const uploads=[];
  const worker=dailyWorker({db:jobs,source,dir,business:"test",
    now:()=>new Date(index?"2026-12-16T06:01:00Z":"2026-12-16T05:59:00Z"),
    loadKey:async id=>id?keys.find(k=>k.id===id):keys[index],
    drive:{ownerBusiness:"test",ensureFolders:async()=>({Respaldos:"test"}),
      createOnce:async (_,id)=>{if(offline) throw {status:401}; uploads.push(id);}}});
  await Promise.all([worker.tick(),worker.tick()]);
  assert.equal(worker.list().length,1);
  assert.equal(worker.list()[0].status,"reautorizar");
  index=1;offline=false;
  await worker.tick();
  await worker.tick();
  assert.equal(new Set(uploads).size,2);
  assert.equal(uploads.length,2);
  assert.ok(worker.list().every(j=>j.status==="sincronizado"));
});
