import assert from "node:assert/strict";
import test from "node:test";
import { fixture } from "./runtime.mjs";
import { panel } from "./client-fixture.mjs";

function example() {
  const { api, state } = fixture();
  api.inicializarControl();
  const owner = api.registrarUsuarioControl({ nombre:"Ana", correo:"ana@example.invalid" });
  const contact = api.registrarUsuarioControl({ nombre:"Luis", correo:"luis@example.invalid" });
  const record = { nombre:"Centro", propietario_id:owner.id, plan_id:api.obtenerCatalogoControl().planes[0].id,
    inicio:"2026-12-01", vencimiento:"2026-12-31" };
  const shop = api.registrarNegocioControl(record).negocio_id;
  return { api, state, contact, record, shop };
}

test("registra un vendedor, vincula un negocio y edita la tasa sin crear membresías", async () => {
  const { api, contact, shop } = example();
  const ui = await panel(api);
  await ui.click("Vendedores");
  await ui.click("Nuevo vendedor");
  await ui.submit({ usuario_id:contact.id, tasa:"4.75" });
  const seller = api.obtenerPanelControl().vendedores[0];
  assert.equal(seller.comision_pb, 475);
  await ui.click("Negocios");
  await ui.click("Abrir");
  await ui.click("Editar negocio");
  await ui.submit({ vendedor_id:seller.id });
  const detail = api.obtenerNegocioControl(shop);
  assert.equal(detail.NEGOCIOS[0].vendedor_id, seller.id);
  assert.equal(detail.MEMBRESIAS.length, 1);
  assert.ok(!detail.USUARIOS.some(u => u.id === contact.id));
  await ui.click("Vendedores");
  assert.match(ui.main.textContent, /Centro/);
  await ui.click("Editar");
  await ui.submit({ tasa:"100.01" });
  assert.match(ui.editor.textContent, /superar/);
  await ui.submit({ tasa:"7,25" });
  assert.equal(api.obtenerPanelControl().vendedores[0].comision_pb, 725);
});

test("impide altas repetidas, referencias a vendedores suspendidos y cambios de identidad", () => {
  const { api, contact, shop, state, record } = example();
  const fields = { usuario_id:contact.id, comision_pb:1000 };
  const seller = api.registrarVendedorControl(fields);
  assert.throws(() => api.registrarVendedorControl(fields), /duplicada/);
  assert.throws(() => api.editarVendedorControl(seller.id, 1, { usuario_id:record.propietario_id }), /permitidos/);
  api.editarVendedorControl(seller.id, 1, { estado:"suspendido" });
  assert.throws(() => api.editarVendedorControl(seller.id, 1, { estado:"activo" }), /Conflicto/);
  assert.throws(() => api.editarNegocioControl(shop, 1, { vendedor_id:seller.id }), /suspendido/);
  assert.throws(() => api.registrarNegocioControl({ ...record, vendedor_id:seller.id }), /suspendido/);
  state.active = "luis@example.invalid";
  assert.throws(() => api.obtenerPanelControl(), /denegado/);
  assert.throws(() => api.editarVendedorControl(seller.id, 2, { estado:"activo" }), /denegado/);
});
