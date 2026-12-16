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
