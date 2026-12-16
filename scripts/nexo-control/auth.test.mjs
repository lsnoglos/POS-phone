import test from "node:test";
import assert from "node:assert/strict";
import {firebaseIdentity} from "../../src/lib/nexo/staging/identity.server.mjs";
import {firebaseProvider} from "../../src/lib/nexo/staging/auth.mjs";

test("identidad exige SDK, revocación, emisor, destinatario, fecha y sujeto",async()=>{
  const now=Math.floor(Date.now()/1000);
  const p={iss:"https://securetoken.google.com/demo",aud:"demo",sub:"a",uid:"a",email_verified:true,
    firebase:{sign_in_provider:"password"},iat:now,auth_time:now,exp:now+60};
  const check=patch=>firebaseIdentity({verifyIdToken:async (token,revoked)=>{
    assert.equal(revoked,true);
    return {...p,...patch};
  }},"demo","test");
  assert.deepEqual(await check({}),{provider:"firebase",subject:"a"});
  for (const patch of [{iss:"otro"},{aud:"otro"},{exp:now},{uid:"b"},{email_verified:false}])
    await assert.rejects(check(patch));
  await assert.rejects(firebaseIdentity({verifyIdToken:async()=>{throw Error("firma")}},"demo","bad"),/firma/);
  assert.throws(()=>firebaseProvider(null,null),/CONFIGURED/);
});

test("vinculación exige reautenticación y no se hace por coincidencia de correo",async()=>{
  const events=[];
  const provider=firebaseProvider({app:{options:{projectId:"demo"}},currentUser:{emailVerified:true}},
    {GoogleAuthProvider:class {},EmailAuthProvider:{credential:()=>({})},
    reauthenticateWithCredential:async()=>{events.push("verify");throw Error("denied")},
    linkWithPopup:()=>events.push("link")});
  await assert.rejects(provider.linkGoogle(""),/denied/);
  assert.deepEqual(events,["verify"]);
});
