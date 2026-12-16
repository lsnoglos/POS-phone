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
