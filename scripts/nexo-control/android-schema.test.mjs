import {test} from "node:test";
import assert from "node:assert/strict";
import {DatabaseSync} from "node:sqlite";
import {readFileSync} from "node:fs";
const file=name=>readFileSync("android/app/src/main/java/com/nexopos/free/"+name+".kt","utf8");
const store=file("Store");
test("SQLite Android v7 mantiene cantidades y rechaza devoluciones inválidas al restaurar",()=>{
  const db=new DatabaseSync(":memory:");
  for(const [,sql] of store.matchAll(/db.execSQL\("(CREATE (?:TABLE (?:line_units|refunds)|INDEX refund_line)[^"]+)"/g))db.exec(sql);
  db.exec("CREATE TABLE lines(id TEXT,qty INTEGER); INSERT INTO lines VALUES('l',3)");
  const update=store.match(/db.execSQL\("UPDATE "\+table\+" (SET qty=qty\*1000)"/)[1];
  db.exec("UPDATE lines "+update);
  assert.equal(db.prepare("SELECT qty FROM lines").get().qty,3000);
  db.exec("INSERT INTO line_units VALUES('l','libra',5000,1000)");
  const insert=db.prepare("INSERT INTO refunds VALUES(?,'l','2026-12-16',?,100,70,'Cambio','Prueba')");
  const check=db.prepare(store.match(/rawQuery\("(SELECT r.line_id FROM refunds[^"]+)"/)[1]);
  insert.run("a",1000);
  assert.throws(()=>insert.run("a",1000));
  assert.throws(()=>insert.run("b",-1));
  assert.equal(check.get(),undefined);
  insert.run("c",3000);
  assert.equal(check.get().line_id,"l");
  db.close();
});
test("Google restaura y crea todas las pestañas de v2",()=>{
  const cloud=file("GoogleCloud");
  for(const [,tab] of store.matchAll(/"([A-Za-z]+)" to "SELECT /g))
    assert.ok(cloud.split('"'+tab+'"').length>=4,tab);
});
