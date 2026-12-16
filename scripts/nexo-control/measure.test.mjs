import test from "node:test";
import assert from "node:assert/strict";
import {milli,baseQty,amount,byValue,defaults,validateMeasure} from "../../src/lib/nexo/measure.ts";
test("base y precisión de venta para los tres planes",()=>{
  assert.equal(defaults().initial,1);
  for(const [text,n] of [["5.12",5120],["2,54",2540],["0.750",750],["3.125",3125],["0.5",500],["250",250000]])
    assert.equal(milli(text),n);
  assert.throws(()=>milli("1.0001"));
  assert.throws(()=>baseQty(.5,1,0));
  assert.throws(()=>baseQty(.001,.5));
  assert.throws(()=>validateMeasure("libra",{...defaults(),purchase:"litro"}));
  assert.equal(baseQty(3,100),300);
  assert.equal(baseQty(250,.001),.25);
});
test("mitad hacia arriba y aproximación por importe",()=>{
  assert.equal(amount(101,.5),51);
  assert.equal(byValue(5000,1800,2),2.78);
  assert.equal(amount(1800,2.78)-5000,4);
});
import {saleQuantity,consume} from "../../src/lib/nexo/measure.ts";
import {calcCart,chunkCents} from "../../src/lib/nexo/money.ts";
test("dos piezas, modificación, control agregado y devolución exacta",()=>{
  const unit={...defaults("libra"),precision:3,variable:true};
  const lines=[2.54,.5];
  lines[0]=2.12;
  const cart=calcCart({lines:lines.map(qty=>({qty,unitPriceCents:1001,costCents:100,discountCents:0,taxExempt:false})),orderDiscountCents:0,taxRateBps:1500});
  assert.equal(cart.subtotalCents,2623);
  assert.equal(cart.costCents,262);
  assert.equal(chunkCents(101,.3,0,.1)+chunkCents(101,.3,.1,.2),101);
  assert.throws(()=>lines.reduce((s,q)=>consume(s,saleQuantity(unit,q).base),2.5));
  assert.equal(lines.reduce((s,q)=>consume(s,q),3),.38);
});
test("el lector acepta una presentación fija sin liberar la edición de la base",()=>{
  const option={unit:"bolsa",price:2500,factor:5,code:"B"};
  const config={...defaults("libra"),initial:2,manual:false,options:[option]};
  assert.equal(saleQuantity(config,1,1).base,5);
  assert.throws(()=>saleQuantity(config,1,0));
  assert.throws(()=>saleQuantity(config,.5,1));
  assert.throws(()=>validateMeasure("libra",{...config,options:[{...option,factor:.5}]}));
});
