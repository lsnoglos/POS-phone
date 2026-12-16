import test from "node:test";
import assert from "node:assert/strict";
import {DatabaseSync} from "node:sqlite";
import {inventory,migrateStock} from "../../src/lib/nexo/staging/stock.mjs";

test("migración repetible, alias internos y de fábrica separados por negocio",()=>{
  const db=new DatabaseSync(":memory:");
  migrateStock(db);
  const a=inventory(db,"A"),b=inventory(db,"B");
  a.add("azul-M",5000,["001","NX:a"]);
  b.add("rojo-L",1000,["001"]);
  migrateStock(db);
  assert.equal(a.resolve("001"),"azul-M");
  assert.equal(a.resolve("NX:a"),"azul-M");
  assert.equal(b.resolve("001"),"rojo-L");
  assert.throws(()=>a.add("otro",1,["001"]));
  assert.equal(a.stock("otro"),undefined);
  db.close();
});

test("fracciones, equivalencias, combos, apartados, rollback e idempotencia",()=>{
  const db=new DatabaseSync(":memory:");
  migrateStock(db);
  const a=inventory(db,"A");
  a.add("arroz",10000);a.add("frijol",1000);
  const recipes=new Map([["bolsa",[{sku:"arroz",unitsMilli:2000}]],
    ["combo",[{sku:"arroz",unitsMilli:1000},{sku:"frijol",unitsMilli:1000}]]]);
  const lines=[{presentation:"bolsa",milli:1250},{presentation:"combo",milli:1000}];
  a.consume("1",lines,recipes,true);
  a.consume("1",lines,recipes,true);
  assert.equal(a.stock("arroz"),6500);
  assert.throws(()=>a.consume("1",lines,recipes),/Conflicto/);
  assert.throws(()=>a.consume("2",lines,recipes),/insuficiente/);
  assert.equal(a.stock("arroz"),6500);
  a.complete("1","cancelado");
  a.complete("1","cancelado");
  assert.equal(a.stock("arroz"),10000);
  a.consume("2",lines,recipes,true);
  a.complete("2","vendido");
  assert.throws(()=>a.complete("2","cancelado"));
  assert.equal(a.stock("arroz"),6500);
  db.close();
});
