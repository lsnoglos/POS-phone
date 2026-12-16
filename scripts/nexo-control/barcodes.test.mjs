import test from "node:test";
import assert from "node:assert/strict";
import {randomUUID} from "node:crypto";
import {internalCode,decodeInternal} from "../../src/lib/nexo/barcodes.ts";

test("CODE 128 interno reversible, sin colisiones ni números GS1",()=>{
  const all=new Set();
  for(let i=0;i<1000;i++){
    const id=randomUUID(),code=internalCode(id);
    assert.match(code,/^NX:[\w-]{22}$/);
    assert.equal(decodeInternal(code),id);
    all.add(code);
  }
  assert.equal(all.size,1000);
  assert.equal(decodeInternal("0123456789123"),null);
  assert.throws(()=>internalCode("x"));
});
