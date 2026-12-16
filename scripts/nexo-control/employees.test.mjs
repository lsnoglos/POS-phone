import assert from "node:assert/strict";
import test from "node:test";
import { fixture } from "./runtime.mjs";

function setup() {
  const {api,state} = fixture();
  api.inicializarControl();
  const contact = nombre => api.registrarUsuarioControl({nombre,correo:nombre+"@example.invalid"}).id;
  const owner = contact("ana"), staff = contact("bob"), other = contact("cam");
  const create = nombre => api.registrarNegocioControl({nombre, propietario_id:owner,
    plan_id:api.obtenerCatalogoControl().planes.find(p=>p.codigo==="COMERCIAL").id,
    inicio:"2026-12-01", vencimiento:"2026-12-31"}).negocio_id;
  const id = create("Centro");
  const save = (u,rev=0,f={rol:"cashier"},b=id)=>api.guardarEmpleadoControl(b,u,rev,f);
  return {api,state,owner,staff,other,create,id,save};
}

test("aislamiento, cupos, reactivación y revocación permanente",()=>{
  const {api,id,save,staff,other,create} = setup();
  const b = create("Norte");
  save(staff);
  save(staff,0,{rol:"admin"},b);
  assert.throws(()=>save(other),/cupos/);
  save(staff,1,{estado:"suspendido"});
  save(other);
  assert.throws(()=>save(staff,2,{estado:"activo"}),/cupos/);
  save(other,1,{estado:"revocado"});
  assert.throws(()=>save(other,2,{estado:"activo"}),/protegida/);
  save(staff,2,{estado:"activo"});
  const members = api.obtenerPanelControl().miembros;
  assert.equal(members.find(m=>m.negocio_id===b && m.usuario_id===staff).revision,1);
  assert.equal(members.filter(m=>m.negocio_id===id).length,3);
});

test("protege propietario, revisión, identidad y acceso al panel",()=>{
  const {api,state,save,owner,staff} = setup();
  assert.throws(()=>save(owner,1,{estado:"suspendido"}),/protegida/);
  assert.throws(()=>save(staff,0,{rol:"owner"}),/protegida/);
  assert.throws(()=>save(staff,0,{plan_id:"otro"}),/permitidos/);
  assert.throws(()=>api.editarUsuarioControl(staff,1,{firebase_uid:"fake"}),/permitidos/);
  api.editarUsuarioControl(staff,1,{estado:"suspendido"});
  assert.throws(()=>save(staff),/autorizada/);
  api.editarUsuarioControl(staff,2,{estado:"activo"});
  assert.equal(api.listarUsuariosControl().find(u=>u.id===staff).estado,"pendiente");
  save(staff);
  assert.throws(()=>save(staff),/revisión/);
  state.active = "fake@example.invalid";
  assert.throws(()=>save(staff,1,{estado:"suspendido"}));
});

function verifiedTeam(api, owner, staff, other, callback) {
  return api.withControl_(false, book => {
    // Simulate the future trusted identity registry and technical release in memory.
    for (const user of book.tables.USUARIOS) {
      user.estado = "activo";
      user.firebase_uid = user.id;
    }
    book.tables.MODULOS.find(m=>m.codigo==="EMPLEADOS").estado_tecnico="validado";
    return callback(book,...[owner,staff,other].map(subject=>({provider:"firebase",subject})));
  });
}

test("invitación vinculada a sujeto y negocio, de un solo uso",()=>{
  const {api,id,owner,staff,other,state} = setup();
  verifiedTeam(api,owner,staff,other,(book,a,b,c)=>{
    assert.throws(()=>api.inviteEmployee_(book,id,c,staff,"cashier",null),/autorizado/);
    const {membership,token}=api.inviteEmployee_(book,id,a,staff,"cashier",null);
    assert.ok(!JSON.stringify([...state.props]).includes(token));
    const accept=(who=b,code=token,business=id)=>api.acceptEmployee_(book,business,who,membership,code);
    assert.throws(()=>accept(c),/inválida/);
    assert.throws(()=>accept(b,"fake"),/inválida/);
    assert.throws(()=>accept(b,token,other),/inválida/);
    accept();
    assert.throws(()=>accept(),/inválida/);
  });
});

test("expiración e identidad sin verificar bloquean el alta",()=>{
  const {api,id,owner,staff,other,state}=setup();
  verifiedTeam(api,owner,staff,other,(book,a,b)=>{
    const {membership,token}=api.inviteEmployee_(book,id,a,staff,"cashier",null);
    const key="invite."+membership;
    state.props.set(key,JSON.stringify({...JSON.parse(state.props.get(key)),expires:1}));
    assert.throws(()=>api.acceptEmployee_(book,id,b,membership,token),/inválida/);
    assert.throws(()=>api.acceptEmployee_(book,id,{email:"bob@example.invalid"},membership,token),/Identidad/);
  });
});

test("reducción conserva dueño y permite elegir personal sin borrar historia",()=>{
  const {api,id,owner,staff,other,save}=setup();
  api.editarSuscripcionControl(id,1,{usuarios:3},[]);
  save(staff);
  save(other);
  api.editarSuscripcionControl(id,2,{usuarios:2},[]);
  verifiedTeam(api,owner,staff,other,(book,a,b,c)=>{
    const terms=api.teamTerms_(book,id);
    const seats=api.seated_(book,terms);
    assert.equal(seats.length,2);
    assert.equal(seats[0].usuario_id,owner);
    const excluded=seats[1].usuario_id===staff?c:b;
    assert.throws(()=>api.effectiveAccess_(book,id,excluded),/cupo/);
    const keep=api.ownerTeam_(book,id,a).find(m=>m.usuario_id===excluded.subject);
    api.selectTeam_(book,id,a,[keep.id]);
    assert.equal(api.effectiveAccess_(book,id,excluded).member.id,keep.id);
    assert.equal(api.ownerTeam_(book,id,a).length,3);
  });
});

test("intersección de contrato, disponibilidad, permisos, vigencia y regulación",()=>{
  const {api,id,owner,staff,other,save,state}=setup();
  save(staff);
  verifiedTeam(api,owner,staff,other,(book,a,b)=>{
    const access=()=>api.effectiveAccess_(book,id,b);
    assert.equal(access().permissions.length,0);
    book.tables.MODULOS.find(m=>m.codigo==="VENTAS").estado_tecnico="validado";
    assert.equal(access().permissions.join(),"sell");
    assert.throws(()=>api.manageEmployee_(book,id,a,staff,1,{permisos:'["team"]'}),/delegables/);
    assert.throws(()=>api.manageEmployee_(book,id,a,staff,1,{plan_id:"x"}),/permitidos/);
    api.manageEmployee_(book,id,a,staff,1,{permisos:"[]"});
    assert.equal(access().permissions.length,0);
    api.requestSeats_(book,id,a,4);
    assert.ok(state.props.has("seats."+id));
    book.tables.NEGOCIOS[0].estado="suspendido";
    const ownerView=api.effectiveAccess_(book,id,a);
    assert.ok(ownerView.history);
    assert.equal(ownerView.permissions.length,0);
    assert.throws(()=>api.ownerTeam_(book,id,a),/autorizado/);
  });
});

import {generateKeyPairSync} from "node:crypto";
import {verifyLicense} from "../../laboratorio/license.mjs";

test("RSA real, alteración, sustitución, expiración, reloj, cupos de dispositivo y suspensión",async()=>{
  const {api,id,owner,staff,other,save,state}=setup();
  save(staff);
  const {privateKey,publicKey}=generateKeyPairSync("rsa",{modulusLength:2048});
  state.props.set("LICENSE_KID","test");
  state.props.set("LICENSE_RSA_PRIVATE",privateKey.export({type:"pkcs8",format:"pem"}));
  const envelope=verifiedTeam(api,owner,staff,other,(book,a,b)=>{
    book.tables.MODULOS.find(m=>m.codigo==="VENTAS").estado_tecnico="validado";
    book.tables.SUSCRIPCIONES[0].vencimiento="2099-12-31";
    const issue=fp=>api.issueLicense_(book,id,b,fp.repeat(64),"web");
    const first=issue("a");
    assert.throws(()=>issue("b"),/Dispositivo/);
    api.manageEmployee_(book,id,a,staff,1,{permisos:"[]"});
    assert.throws(()=>issue("a"),/denegada/);
    api.manageEmployee_(book,id,a,staff,2,{estado:"suspendido"});
    assert.throws(()=>issue("a"),/membresía/);
    return first;
  });
  const key=await crypto.subtle.importKey("jwk",publicKey.export({format:"jwk"}),
    {name:"RSASSA-PKCS1-v1_5",hash:"SHA-256"},false,["verify"]);
  const keys=new Map([["test",key]]);
  const p=JSON.parse(envelope.payload);
  const check=(e=envelope,expected=p,now=p.issued,clock={last:0,issued:0})=>verifyLicense(e,keys,expected,clock,now);
  assert.equal((await check()).renew,false);
  const service=protectedService({load:async()=>({keys,envelope,expected:p,clock:{last:0,issued:0}}),
    advance:async()=>{}},new Map([["sale.create",scope=>scope.business],["fiscal.issue",()=>assert.fail()]]));
  assert.deepEqual(await service("menu"),["sale.create"]);
  assert.equal(await service("sale.create",{business:"fake"}),id);
  for(const op of ["fiscal.issue","inventory.write","settings.write","reports.export","__proto__"])
    await assert.rejects(service(op),/restringida/);
  const ledger=new DatabaseSync(":memory:");
  const persistent=licenseSession(ledger,p,keys,async()=>envelope);
  let scheduled;
  const stop=watchLicense(persistent,{online:()=>true,onConnect:()=>()=>{}},()=>{},Date.now,
    (tick,delay)=>{scheduled=delay;return 1;},()=>{});
  for(let i=0;i<100 && !scheduled;i++) await new Promise(resolve=>setTimeout(resolve,5));
  stop();
  assert.ok(scheduled>86000000 && scheduled<=86400000);
  assert.equal((await refreshOnline(persistent,false)).claims.license,p.license);
  ledger.close();
  const renewed=await check(envelope,p,p.renew);
  assert.ok(renewed.renew);
  await assert.rejects(check(envelope,p,p.issued,renewed.clock),/Reloj/);
  await assert.rejects(check(envelope,p,p.expires),/vigencia/);
  for(const field of ["user","business","membership","device"])
    await assert.rejects(check(envelope,{...p,[field]:"otro"}),/Vínculo/);
  await assert.rejects(check({...envelope,payload:JSON.stringify({...p,modules:["NEXO_FISCAL"]})}),/Firma/);
  await assert.rejects(check({...envelope,signature:"AAAA"}),/Firma/);
});

import {protectedService,refreshOnline} from "../../laboratorio/guard.mjs";
test("primer acceso sin conexión y revocación conectada",async()=>{
  let revoked=false;
  const session={load:async()=>({}),renew:async()=>null,revoke:async()=>{revoked=true}};
  await assert.rejects(refreshOnline(session,false),/conexión/);
  await assert.rejects(refreshOnline(session,true),/revocado/);
  assert.ok(revoked);
});

test("expediente administrativo separado de contratación, disponibilidad y emisión",()=>{
  const {api,id,owner,staff,other}=setup();
  api.registrarExpedienteControl(id,{sucursal:"Centro"});
  verifiedTeam(api,owner,staff,other,(book,a)=>{
    const view=draft=>api.fiscalDemo_(book,id,a,"Centro",draft);
    assert.throws(()=>view(),/restringido/);
    const mod=book.tables.MODULOS.find(m=>m.codigo==="NEXO_FISCAL");
    mod.estado_tecnico="validado";
    assert.throws(()=>view(),/restringido/);
    book.tables.PLAN_MODULOS.filter(r=>r.modulo_id===mod.id).forEach(r=>r.contratado=true);
    const result=view({sucursal:"Centro",autorizacion:"TEST"});
    assert.equal(result.dossier.status,"pendiente");
    assert.equal(result.complete,false);
    assert.equal(result.real,false);
    assert.throws(()=>view({estado:"verificada"}),/permitidos/);
  });
});

test("reinvitar invalida el token anterior sin crear otra membresía",()=>{
  const {api,id,owner,staff,other}=setup();
  verifiedTeam(api,owner,staff,other,(book,a,b)=>{
    const old=api.inviteEmployee_(book,id,a,staff,"cashier",null);
    const next=api.inviteEmployee_(book,id,a,staff,"inventory",null);
    assert.equal(next.membership,old.membership);
    assert.throws(()=>api.acceptEmployee_(book,id,b,old.membership,old.token),/inválida/);
    api.acceptEmployee_(book,id,b,next.membership,next.token);
    assert.equal(api.effectiveAccess_(book,id,b).member.rol,"inventory");
  });
});

import {panel} from "./client-fixture.mjs";
test("panel privado asocia, filtra y suspende al empleado",async()=>{
  const {api,id,staff}=setup();
  const ui=await panel(api);
  await ui.click("Usuarios");
  await ui.click("Asociar empleado");
  await ui.submit({negocio:id,usuario:staff,rol:"cashier",permisos:"sell, cash"});
  assert.ok(!ui.editor.open,ui.editor.textContent);
  assert.match(ui.main.textContent,/Centro · Cajero/);
  const filter=ui.main.all().find(e=>e.name==="rol");
  filter.value="cashier";
  filter.onchange();
  assert.doesNotMatch(ui.main.textContent,/ana@example/);
  await ui.click("Editar empleado");
  await ui.submit({estado:"suspendido"});
  assert.equal(api.obtenerPanelControl().miembros.find(m=>m.usuario_id===staff).estado,"suspendido");
});

import {DatabaseSync} from "node:sqlite";
import {licenseSession,watchLicense} from "../../laboratorio/session.mjs";

test("reconexión y revocación invalidan lecturas anteriores en SQLite",async()=>{
  const db=new DatabaseSync(":memory:");
  const expected={user:"U",business:"B",membership:"M",device:"D",platform:"web",fingerprint:"f"};
  const session=licenseSession(db,expected,new Map(),async()=>null);
  const first=session.load();
  session.replace({test:"old"},{last:100,issued:50},first.clock);
  const current=session.load();
  const again=licenseSession(db,expected,new Map(),async()=>null);
  assert.equal(again.load().clock.last,100);
  await assert.rejects(refreshOnline(again,true),/revocado/);
  assert.throws(()=>session.replace(current.envelope,{last:101,issued:51},current.clock),/obsoleta/);
  assert.equal(session.load().envelope,null);
  assert.equal(session.load().clock.issued,50);
  let connect,disconnected=false;
  const events=[];
  const stop=watchLicense(session,{online:()=>true,onConnect:fn=>{connect=fn;return ()=>{disconnected=true}}},
    message=>events.push(message),Date.now,()=>0,()=>{});
  await new Promise(resolve=>setImmediate(resolve));
  await connect();
  stop();
  assert.ok(disconnected);
  assert.deepEqual(events,["revalidar","revalidar"]);
  db.close();
});

test("suspensión conserva ámbito de exportación solo para dueño verificado",()=>{
  const {api,id,owner,staff,other,save}=setup();
  save(staff);
  api.editarNegocioControl(id,1,{estado:"suspendido"});
  verifiedTeam(api,owner,staff,other,(book,a,b)=>{
    assert.equal(api.ownerHistoryScope_(book,id,a,"history.export").negocio_id,id);
    assert.throws(()=>api.ownerHistoryScope_(book,id,b,"history.export"),/restringido/);
    assert.throws(()=>api.ownerHistoryScope_(book,id,a,"sale.create"),/restringido/);
  });
});

import {fiscalService} from "../../laboratorio/fiscal/service.mjs";
import {tmpdir} from "node:os";
import {mkdtempSync,rmSync} from "node:fs";
test("borrador con revisión, expediente, autorización por acción y emisión solo de muestra",t=>{
  const {api,id,owner,staff,other,save}=setup();
  save(staff,0,{rol:"custom",permisos:'["fiscal.read"]'});
  const dir=mkdtempSync(tmpdir()+"/fiscal-");
  const db=new DatabaseSync(dir+"/settings.sqlite");
  t.after(()=>{db.close();rmSync(dir,{recursive:true});});
  verifiedTeam(api,owner,staff,other,(book,a,b)=>{
    for(const mod of book.tables.MODULOS.filter(m=>m.codigo==="NEXO_FISCAL")){
      mod.estado_tecnico="validado";
      book.tables.PLAN_MODULOS.filter(r=>r.modulo_id===mod.id).forEach(r=>r.contratado=true);
    }
    let identity=a;
    const service=fiscalService(db,dir+"/sample.sqlite","test",id,"Centro",
      (business,branch,draft)=>api.fiscalDemo_(book,business,identity,branch,draft));
    const draft={regimen:"general",razon:"Ejemplo",comercial:"Ejemplo",ruc:"FICTICIO",direccion:"Prueba",
      telefono:"FICTICIO",sucursal:"Centro",autorizacion:"DEMO",fecha:"2026-12-01",inicio:"2026-12-01",
      serie:"TEST",desde:"1",hasta:"50",inicial:"3",version:"demo",formato:"carta",
      impuestos:"Prueba",tratamientos:"Prueba"};
    service.save(0,{sucursal:"Centro"});
    assert.throws(()=>service.save(0,draft),/obsoleta/);
    assert.throws(()=>service.exportJSON(),/incompleta/);
    service.save(1,draft);
    assert.equal(service.history().length,2);
    assert.throws(()=>service.issue({mode:"real"}),/bloqueada/);
    const doc=service.issue({mode:"demo",kind:"contado",request:"test",customer:"Ficticio",user:"fake",
      currency:"NIO",rateMicros:1000000,lines:[{name:"Prueba",product:"A",unit:20,milli:1000,
        included:false,tax:"exento",bps:0,discount:0}]});
    assert.equal(doc.number,3);
    assert.equal(doc.input.user,owner);
    identity=b;
    assert.equal(service.read().values.serie,"TEST");
    assert.throws(()=>service.exportJSON(),/restringido/);
    assert.throws(()=>service.save(2,draft),/consulta/);
    assert.throws(()=>service.issue({mode:"demo",kind:"anulacion"}),/restringido/);
  });
});
