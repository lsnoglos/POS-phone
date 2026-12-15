import assert from "node:assert/strict";
import test from "node:test";
import { fixture } from "./runtime.mjs";
import { panel } from "./client-fixture.mjs";

test("el panel comprueba propietario e instalación en cada petición y solo incluye recursos locales previstos", () => {
  const { api, state } = fixture();
  assert.throws(() => api.doGet(), /Inicialice/);
  api.inicializarControl();
  assert.equal(api.doGet().title, "NEXO Control");
  assert.throws(() => api.panelPart_("Schema"), /inválido/);
  assert.equal(api.obtenerPanelControl().matriz.filas.length, 0);
  state.effective = "someone@example.invalid";
  assert.throws(() => api.doGet(), /denegado/);
  assert.throws(() => api.obtenerPanelControl(), /denegado/);
});

test("el directorio registra un propietario pendiente, abre su negocio y conserva el historial al suspender", async () => {
  const { api, state } = fixture();
  api.inicializarControl();
  const ui = await panel(api);
  assert.match(ui.main.textContent, /primer negocio/);
  await ui.click("Nuevo negocio");
  await ui.submit({ nombre: "Persona", correo: "uno@example.invalid" });
  assert.ok(ui.editor.open);
  assert.equal(ui.formField("propietario_id").value, api.listarUsuariosControl()[0].id);
  await ui.submit({ nombre: "Tienda <Centro>", plan_id: api.obtenerCatalogoControl().planes[1].id, vencimiento: "2027-01-15" });
  assert.match(ui.main.textContent, /Tienda <Centro>/);
  assert.match(ui.main.textContent, /Propietario/);
  assert.match(ui.main.textContent, /Pendiente/);
  const snapshot = api.obtenerPanelControl();
  assert.equal(snapshot.miembros.length, 1);
  assert.doesNotMatch(JSON.stringify(snapshot), /google_sub|firebase_uid|ADMINISTRADORES|"AUDITORIA":/);
  assert.ok(!JSON.stringify(snapshot).includes(state.id));
  await ui.click("Editar negocio");
  await ui.submit({ estado: "suspendido" });
  assert.match(ui.main.textContent, /Suspendida/);
  await ui.click("Usuarios");
  assert.match(ui.main.textContent, /Persona/);
  await ui.click("Tienda <Centro> · Propietario");
  assert.match(ui.main.textContent, /1 de 2 plazas/);
  await ui.click("← Todos los negocios");
  assert.match(ui.main.textContent, /Suspendida/);
});

test("una edición concurrente conserva el formulario y muestra el conflicto sin sobrescribir", async () => {
  const { api } = fixture();
  api.inicializarControl();
  const owner = api.registrarUsuarioControl({ nombre: "Ada", correo: "ada@example.invalid" });
  const { negocio_id: id } = api.registrarNegocioControl({
    nombre: "Uno", propietario_id: owner.id, plan_id: api.obtenerCatalogoControl().planes[0].id,
    inicio: "2026-01-01", vencimiento: "2026-12-31",
  });
  const ui = await panel(api);
  await ui.click("Abrir");
  await ui.click("Editar negocio");
  api.editarNegocioControl(id, 1, { nombre: "Dos" });
  await ui.submit({ nombre: "Tres" });
  assert.ok(ui.editor.open);
  assert.match(ui.editor.textContent, /Conflicto/);
  assert.equal(api.obtenerNegocioControl(id).NEGOCIOS[0].nombre, "Dos");
});
