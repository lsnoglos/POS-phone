import assert from "node:assert/strict";
import test from "node:test";
import { fixture } from "./runtime.mjs";
import { panel } from "./client-fixture.mjs";

function shop() {
  const { api, state } = fixture();
  api.inicializarControl();
  const owner = api.registrarUsuarioControl({ nombre:"Ana", correo:"ana@example.invalid" });
  const contact = api.registrarUsuarioControl({ nombre:"Luis", correo:"luis@example.invalid" });
  const seller = api.registrarVendedorControl({ usuario_id:contact.id, comision_pb:500 });
  const fields = { nombre:"Centro", propietario_id:owner.id, vendedor_id:seller.id,
    plan_id:api.obtenerCatalogoControl().planes[0].id, inicio:"2026-12-01", vencimiento:"2026-12-31" };
  const id = api.registrarNegocioControl(fields).negocio_id;
  const read = () => api.obtenerNegocioControl(id);
  const pay = (patch = {}, revision = 1) => api.registrarPagoControl(id, revision, {
    monto_centavos:10010, fecha:state.day, referencia:"R1", revision_negocio:1, revision_vendedor:1, ...patch,
  });
  return { api, state, seller, id, read, pay, fields };
}

test("pago, renovación, comisión y auditoría se guardan en un solo lote o se revierten juntos", () => {
  const { state, pay, read } = shop();
  const original = read();
  const count = state.writes;
  const renewal = { renovado_hasta:"2027-01-31" };
  state.rejectBatch = true;
  assert.throws(() => pay(renewal), /rechazado/);
  assert.deepEqual(read(), original);
  state.rejectBatch = false;
  const receipt = pay(renewal);
  assert.equal(receipt.comision_centavos, 501);
  const saved = read();
  assert.equal(saved.SUSCRIPCIONES[0].vencimiento, renewal.renovado_hasta);
  assert.equal(saved.COMISIONES[0].pago_id, saved.PAGOS[0].id);
  assert.equal(saved.COMISIONES[0].estado, "pendiente");
  assert.equal(saved.AUDITORIA.length, original.AUDITORIA.length + 3);
  assert.throws(() => pay(renewal), /desactualizados/);
  assert.throws(() => pay({ referencia:" R1 " }, 2), /ya fue registrada/);
  assert.equal(state.writes, count + 1);
});

test("el servidor conserva la tasa histórica y rechaza importes, fechas y versiones inválidos", () => {
  const { api, state, seller, read, pay } = shop();
  const count = state.writes;
  for (const patch of [
    { monto_centavos:0 }, { monto_centavos:0.5 }, { monto_centavos:-3 }, { referencia:" " },
    { fecha:"2026-12-16" }, { renovado_hasta:"2026-12-31" }, { comision_pb:9000 }, { revision_negocio:4 },
  ]) assert.throws(() => pay(patch));
  assert.equal(count, state.writes);
  pay();
  api.editarVendedorControl(seller.id, 1, { comision_pb:1000 });
  assert.throws(() => pay({ referencia:"R2" }), /vendedor cambió/);
  pay({ referencia:"R2", revision_vendedor:2 });
  assert.deepEqual(Array.from(read().COMISIONES, c => c.monto_centavos), [501,1001]);
  assert.equal(api.commissionCents_(99999999999999, 10000), 99999999999999);
  assert.equal(read().SUSCRIPCIONES[0].revision, 1);
});

test("la renovación respeta una suspensión y no crea comisión para vendedor suspendido", () => {
  const { api, id, seller, read, pay } = shop();
  api.editarSuscripcionControl(id, 1, { estado:"suspendida" });
  api.editarVendedorControl(seller.id, 1, { estado:"suspendido" });
  pay({ revision_vendedor:2, renovado_hasta:"2027-03-01" }, 2);
  assert.equal(read().COMISIONES.length, 0);
  assert.equal(read().SUSCRIPCIONES[0].estado, "suspendida");
  assert.equal(read().SUSCRIPCIONES[0].vencimiento, "2027-03-01");
});

test("una comisión se resuelve una sola vez y solo en su negocio por el titular", () => {
  const { api, id, state, read, pay, fields } = shop();
  pay();
  const c = read().COMISIONES[0];
  const other = api.registrarNegocioControl({ ...fields, nombre:"Otra" }).negocio_id;
  assert.throws(() => api.resolverComisionControl(other, c.id, 1, "anulada"), /pendientes/);
  assert.throws(() => api.resolverComisionControl(id, c.id, 1, "activa"), /pendientes/);
  api.resolverComisionControl(id, c.id, 1, "anulada");
  assert.throws(() => api.resolverComisionControl(id, c.id, 2, "pagada"), /pendientes/);
  assert.equal(read().COMISIONES[0].estado, "anulada");
  state.active = "";
  assert.throws(() => pay(), /denegado/);
  assert.throws(() => api.resolverComisionControl(id, c.id, 1, "pagada"), /denegado/);
});

test("el panel anota un pago, actualiza la ficha, liquida la comisión y muestra el resumen", async () => {
  const { api, read } = shop();
  const ui = await panel(api);
  await ui.click("Pagos");
  await ui.click("Ver historial");
  await ui.click("Registrar pago");
  await ui.submit({ monto:"100,10", referencia:"R-123", renovado_hasta:"2027-01-31" });
  assert.match(ui.main.textContent, /R-123/);
  assert.match(ui.main.textContent, /31\/01\/2027/);
  await ui.click("Resolver");
  await ui.submit({ estado:"pagada" });
  assert.equal(read().COMISIONES[0].estado, "pagada");
  assert.match(ui.main.textContent, /Pagada/);
  assert.equal(api.obtenerPanelControl().matriz.filas[0].pagos.pendientes, 0);
});
