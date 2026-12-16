import { DatabaseSync } from "node:sqlite";
import { randomUUID } from "node:crypto";
export const watermark="MUESTRA SIN VALIDEZ FISCAL";
const sales=["contado","credito","simplificada"];
const reversals=["anulacion","nota_credito","devolucion"];
const kinds=[...sales,...reversals,"proforma","cotizacion","recibo","abono","contingencia"];
function check(condition,message="Datos inválidos") {
  if(!condition) throw Error(message);
}
function integer(n,min=0) {
  check(Number.isSafeInteger(n) && n>=min,"Importe inválido");
  return n;
}
const rounded=(a,b)=>integer(Number((2n*a+b)/(2n*b)));
export function price(line,regime) {
  check(["general","cuota_fija"].includes(regime));
  check(["gravado","exento","exonerado"].includes(line.tax));
  check(typeof line.included==="boolean" && line.name?.trim() && line.product?.trim());
  const rate=integer(line.bps);
  check(rate<=10000 && (line.tax==="gravado" && regime==="general" ? rate>0 : rate===0),"Tasa incompatible");
  const gross=rounded(BigInt(integer(line.unit))*BigInt(integer(line.milli,1)),1000n);
  const discounted=integer(gross-integer(line.discount));
  const vat=rounded(BigInt(discounted)*BigInt(rate),BigInt(line.included?10000+rate:10000));
  const net=discounted-(line.included?vat:0);
  return {...line,gross,net,vat,total:integer(net+vat)};
}
export function openDemo(path,config) {
  const c=structuredClone(config);
  check(c.mode==="demo" && c.business?.trim() && c.station?.trim() && c.branch?.trim() &&
    c.series?.trim() && c.name?.trim() && c.version?.trim() && integer(c.start,1)<=integer(c.end,1));
  const db=new DatabaseSync(path);
  db.exec(`PRAGMA busy_timeout=3000;
    PRAGMA recursive_triggers=ON;
    CREATE TABLE IF NOT EXISTS demo_config(data TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS demo_docs(id TEXT PRIMARY KEY, request TEXT UNIQUE NOT NULL,
      number INTEGER UNIQUE NOT NULL, original TEXT, body TEXT NOT NULL);
    CREATE TRIGGER IF NOT EXISTS keep_docs BEFORE DELETE ON demo_docs BEGIN SELECT RAISE(ABORT,'Inmutable'); END;
    CREATE TRIGGER IF NOT EXISTS freeze_docs BEFORE UPDATE ON demo_docs BEGIN SELECT RAISE(ABORT,'Inmutable'); END;
    CREATE TRIGGER IF NOT EXISTS consecutive BEFORE INSERT ON demo_docs
      WHEN NEW.number != COALESCE((SELECT MAX(number)+1 FROM demo_docs),
        (SELECT json_extract(data,'$.start') FROM demo_config))
      BEGIN SELECT RAISE(ABORT,'Secuencia inválida'); END;`);
  function atomic(fn) {
    db.exec("BEGIN IMMEDIATE");
    try {const result=fn();db.exec("COMMIT");return result;}
    catch(error) {db.exec("ROLLBACK");throw error;}
  }
  try {
    atomic(()=>{
      const stored=db.prepare("SELECT data FROM demo_config").get();
      if(stored) check(stored.data===JSON.stringify(c),"Instancia o configuración distinta");
      else db.prepare("INSERT INTO demo_config VALUES (?)").run(JSON.stringify(c));
    });
  } catch(error) {db.close();throw error;}
  const read=id=>JSON.parse(db.prepare("SELECT body FROM demo_docs WHERE id=?").get(id)?.body??"null");
  function issue(input) {
    const d=structuredClone(input);
    check(d.mode==="demo" && kinds.includes(d.kind) && d.request?.trim() && d.user?.trim() &&
      d.customer?.trim() && ["NIO","USD"].includes(d.currency) && integer(d.rateMicros,1) &&
      !("number" in d) && !("series" in d),"Solo demostración con datos completos");
    return atomic(()=>{
      const prior=db.prepare("SELECT id FROM demo_docs WHERE request=?").get(d.request);
      if(prior) {
        const saved=read(prior.id);
        check(JSON.stringify(saved.input)===JSON.stringify(d),"Solicitud reutilizada");
        return saved;
      }
      const number=db.prepare("SELECT MAX(number)+1 AS n FROM demo_docs").get().n??c.start;
      check(number<=c.end,"Rango agotado");
      let lines;
      if(reversals.includes(d.kind)) {
        const source=read(d.original);
        check(source && sales.includes(source.kind) && d.reason?.trim() &&
          source.input.currency===d.currency && source.input.customer===d.customer &&
          source.input.rateMicros===d.rateMicros && !d.lines,"Referencia inválida");
        check(!db.prepare("SELECT 1 FROM demo_docs WHERE original=?").get(d.original),"Ya revertido");
        lines=source.lines;
      } else {
        check(!d.original && Array.isArray(d.lines) && d.lines.length>0);
        lines=d.lines.map(line=>price(line,c.regime));
      }
      const totals={};
      for(const k of ["gross","discount","net","vat","total"])
        totals[k]=lines.reduce((sum,line)=>integer(sum+line[k]),0);
      const doc={id:randomUUID(),engine:"demo-1",watermark,config:c,input:d,number,
        kind:d.kind,date:new Date().toISOString(),lines,totals};
      const body=JSON.stringify(doc);
      db.prepare("INSERT INTO demo_docs VALUES (?,?,?,?,?)").run(doc.id,d.request,number,d.original??null,body);
      return JSON.parse(body);
    });
  }
  return {issue,read,list:()=>db.prepare("SELECT body FROM demo_docs ORDER BY number").all().map(r=>JSON.parse(r.body)),
    close:()=>db.close()};
}
