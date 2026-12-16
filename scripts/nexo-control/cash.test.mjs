import test from "node:test";
import assert from "node:assert/strict";
import {settle,countCash} from "../../src/lib/nexo/staging/cash.mjs";

test("caja simultánea por moneda y tasas históricas",()=>{
  const input={totalNio:40000,cashNio:5000,cashUsd:1000,cardNio:3000,transferNio:1000,
    buyMicros:36500000,sellMicros:37000000,changeUsd:100};
  const receipt=settle(input);
  input.buyMicros=1;
  assert.equal(receipt.changeNio,1800);
  assert.equal(receipt.buyMicros,36500000);
  assert.throws(()=>settle(input),/insuficiente/);
  assert.throws(()=>settle({...input,creditNio:1}),/cliente/);
  assert.throws(()=>settle({...input,cardNio:40001}),/vuelto/);
  assert.throws(()=>settle({...input,cashNio:1.5}));
});

test("arqueo separado, cantidades enteras y denominaciones únicas",()=>{
  const row={currency:"NIO",denomination:5000,count:2};
  assert.deepEqual(countCash([row,{...row,currency:"USD",count:1}]),{NIO:10000,USD:5000});
  assert.throws(()=>countCash([row,row]));
  assert.throws(()=>countCash([{...row,count:-1}]));
});
