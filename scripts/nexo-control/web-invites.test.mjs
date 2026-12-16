import test from "node:test";
import assert from "node:assert/strict";
import {inviteToken,invitationKey} from "../../src/lib/nexo/invitations.ts";
import {capsFor} from "../../src/lib/nexo/money.ts";
test("invitación web queda vinculada a cuenta y no persiste el código",async()=>{
  const token=inviteToken();
  const key=await invitationKey("alice",token);
  assert.ok(!key.includes(token));
  assert.notEqual(key,await invitationKey("bob",token));
  assert.equal(key,await invitationKey("alice",token.toUpperCase()));
  await assert.rejects(invitationKey("alice","ABC123"));
});
test("quitar último permiso no restaura permisos del rol",()=>{
  assert.deepEqual(capsFor("admin",[]),[]);
  assert.ok(capsFor("admin",null).includes("sell"));
  assert.deepEqual(capsFor("admin",["superadmin"]),[]);
});
