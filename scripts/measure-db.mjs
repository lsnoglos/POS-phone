import {PGlite} from "@electric-sql/pglite";
import {readFileSync} from "node:fs";
import assert from "node:assert/strict";
const db=new PGlite();
await db.exec(readFileSync("migrations/0002_nexo.sql","utf8"));
await db.exec("insert into businesses(id,owner_user_id,name) values('b','u','Ejemplo')");
await db.exec("insert into inventory_movements(id,business_id,product_id,branch_id,qty,reason,created_by) values('x','b','p','s',300,'prueba','u')");
await db.exec(readFileSync("migrations/0010_nexo_medidas.sql","utf8"));
await db.exec("update inventory_movements set qty=qty-5.12-0.5-5-100");
assert.equal(Number((await db.query("select qty from inventory_movements")).rows[0].qty),189.38);

// Execute the actual services. Only replace the production connection and transaction adapter.
import {registerHooks} from "node:module";
import {defaults} from "../src/lib/nexo/measure.ts";
const adapter=new URL("./measure-adapter.mjs",import.meta.url).href;
const hooks=registerHooks({resolve(spec,ctx,next){
  if(spec==="@/lib/db"||spec==="./tx") return {url:adapter,shortCircuit:true};
  if(["./measure","./money","./access"].includes(spec))return next(spec+".ts",ctx);
  return next(spec,ctx);
}});
const {bind}=await import(adapter);
bind(db);
await db.exec(readFileSync("migrations/0011_nexo_precision.sql","utf8"));
const {checkout,returnSale,receivePurchase,getSale}=await import("../src/lib/nexo/commerce.ts");
const {invoiceBlob}=await import("../src/lib/nexo/pdf.ts");
hooks.deregister();
await db.exec(`
  insert into memberships(id,business_id,user_id,role) values('m','b','u','owner');
  insert into branches(id,business_id,name) values('s','b','Central');
  insert into products(id,business_id,name,unit,price_cents,cost_cents)
    values('p','b','Arroz','libra',1000,600);
  insert into stocks values('p','s',0);
  insert into ledger_accounts(id,business_id,code,name,type,system_key)
    select k,'b',k,k,'asset',k from unnest(array['bancos','ventas','inventario','cogs']) k;
`);
const mode={...defaults("libra"),variable:true,precision:3,purchase:"quintal",purchaseFactor:100,options:[{unit:"bolsa",code:"123",factor:5,price:4500}]};
await db.query("update products set measure=$1",[JSON.stringify(mode)]);
const line={productId:"p",qty:5.12,unitPriceCents:1000,discountCents:0};
const order={businessId:"b",branchId:"s",clientId:"venta",note:"",customerId:null,
  cashTenderedCents:0,orderDiscountCents:0,payments:[{method:"transfer",confirmed:true,amountCents:9620}],
  lines:[line,{...line,option:1,factor:5,qty:1,unitPriceCents:4500}]};
const stock=async()=>Number((await db.query("select qty from stocks")).rows[0].qty);
await receivePurchase("u",{businessId:"b",branchId:"s",supplierId:null,number:"C1",method:"transfer",
  note:"",freightCents:0,lines:[{productId:"p",qty:3,unitCostCents:60000}]});
assert.equal(await stock(),300);
await assert.rejects(checkout("otro",order),/autorizado/);
await assert.rejects(checkout("u",{...order,lines:[line,{...line,qty:295}]}),/insuficiente/);
assert.equal(await stock(),300);
const sale=await checkout("u",order);
assert.equal(sale.totalCents,9620);
assert.equal((await checkout("u",order)).idempotent,true);
assert.equal(await stock(),289.88);
const original=(await db.query("select id from sale_items where qty=5.12")).rows[0].id;
const refund={businessId:"b",saleId:sale.saleId,clientId:"parcial",refundMethod:"transfer",
  lines:[{saleItemId:original,qty:.125}]};
assert.equal((await returnSale("u",refund)).totalCents,125);
assert.equal(await stock(),290.005);
assert.equal((await db.query("select id from sale_items where qty=5.12 and returned_qty=0.125")).rows[0].id,original);
const pack=(await db.query("select id from sale_items where base_factor=5")).rows[0].id;
await assert.rejects(returnSale("u",{...refund,clientId:"fraccion",lines:[{saleItemId:pack,qty:.5}]}));
assert.equal(await stock(),290.005);
const receipt=await getSale("u","b",sale.saleId);
assert.equal(receipt.items.find(i=>i.qty===5.12).returnedQty,.125);
for(const format of ["58","80","letter"]){
  const bytes=Buffer.from(await (await invoiceBlob(receipt,format)).arrayBuffer()).toString("latin1");
  assert.ok(bytes.startsWith("%PDF-"));
  assert.match(bytes,/5[.]12/);
  assert.match(bytes,/libra/);
  assert.match(bytes,/bolsa/);
}
await db.close();
