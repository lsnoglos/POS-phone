import assert from "node:assert/strict";
import test from "node:test";
import { fixture } from "./runtime.mjs";
import { panel } from "./client-fixture.mjs";

function shops() {
  const {api,state} = fixture();
  api.inicializarControl();
  const owner = api.registrarUsuarioControl({nombre:"Ana",correo:"ana@example.invalid"});
  const fields = {propietario_id:owner.id,plan_id:api.obtenerCatalogoControl().planes[2].id,
    inicio:"2026-12-01",vencimiento:"2026-12-31"};
  const id = api.registrarNegocioControl({...fields,nombre:"Centro"}).negocio_id;
  const other = api.registrarNegocioControl({...fields,nombre:"Otra"}).negocio_id;
  return {api,state,id,other,read:()=>api.obtenerNegocioControl(id)};
}
test("expediente pendiente no otorga permiso fiscal; edición y resolución auditadas",()=>{
  const {api,id,other,read} = shops();
  const {id:record} = api.registrarExpedienteControl(id,{sucursal:"Principal"});
  assert.equal(read().AUTORIZACIONES_FISCALES[0].estado,"pendiente");
  assert.equal(api.obtenerMatrizControl().filas[0].funciones.NEXO_FISCAL.habilitado,false);
  assert.throws(()=>api.editarExpedienteControl(other,record,1,{numero:"A1"}),/inexistente/);
  assert.throws(()=>api.editarExpedienteControl(id,record,1,{estado:"verificada"}),/no permitidos/);
  assert.throws(()=>api.resolverExpedienteControl(id,record,1,"verificada"),/no permitida/);
  assert.throws(()=>api.resolverExpedienteControl(id,record,1,"revocada"),/número y fecha/);
  api.editarExpedienteControl(id,record,1,{numero:"A1",fecha:"2026-12-10"});
  assert.throws(()=>api.editarExpedienteControl(id,record,1,{numero:"A2"}),/obsoleta/);
  api.resolverExpedienteControl(id,record,2,"revocada");
  assert.throws(()=>api.editarExpedienteControl(id,record,3,{numero:"A2"}),/pendientes/);
  assert.equal(read().AUTORIZACIONES_FISCALES[0].estado,"revocada");
  assert.equal(read().AUDITORIA.filter(e=>e.tabla==="AUTORIZACIONES_FISCALES").length,3);
  assert.equal(api.obtenerNegocioControl(other).AUTORIZACIONES_FISCALES.length,0);
});
test("deniega sesión ajena, campos no permitidos, fechas futuras y lote fallido",()=>{
  const {api,id,state,read}=shops();
  assert.throws(()=>api.registrarExpedienteControl(id,{sucursal:"Principal",estado:"verificada"}));
  assert.throws(()=>api.registrarExpedienteControl(id,{sucursal:"Principal",fecha:"2027-01-01"}));
  state.rejectBatch=true;
  assert.throws(()=>api.registrarExpedienteControl(id,{sucursal:"Principal"}),/rechazado/);
  state.rejectBatch=false;
  assert.equal(read().AUTORIZACIONES_FISCALES.length,0);
  state.active="";
  assert.throws(()=>api.registrarExpedienteControl(id,{sucursal:"Principal"}),/denegado/);
});
test("panel registra expediente, refleja resolución y muestra auditoría",async()=>{
  const {api,read}=shops();
  const ui=await panel(api);
  await ui.click("Fiscal");
  await ui.click("Abrir expediente");
  await ui.click("Nuevo expediente");
  await ui.submit({sucursal:"Principal",numero:"A-123",fecha:"2026-12-10"});
  assert.match(ui.main.textContent,/A-123/);
  assert.match(ui.main.textContent,/Auditoría del negocio/);
  await ui.click("Registrar resolución");
  await ui.submit({estado:"rechazada"});
  assert.equal(read().AUTORIZACIONES_FISCALES[0].estado,"rechazada");
  assert.match(ui.main.textContent,/Rechazada/);
  assert.match(ui.main.textContent,/Emisión fiscal bloqueada/);
});
