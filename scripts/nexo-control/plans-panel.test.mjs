import assert from "node:assert/strict";
import test from "node:test";
import { panel } from "./client-fixture.mjs";
import { fixture } from "./runtime.mjs";

test("crea un plan completo por lote, permite cambiar tarifa y módulos y conserva los originales", async () => {
  const { api, state } = fixture();
  api.inicializarControl();
  const ui = await panel(api);
  await ui.click("Planes");
  await ui.click("Nuevo plan");
  const count = state.writes;
  await ui.submit({ nombre:"Especial", codigo:"especial", mensual_centavos:"98,05", VENTAS:true });
  assert.equal(state.writes, count + 1);
  assert.match(ui.main.textContent, /Especial/);
  const before = api.obtenerCatalogoControl();
  const custom = before.planes.at(-1);
  assert.equal(custom.mensual_centavos, 9805);
  assert.equal(before.asignaciones.filter(a => a.plan_id === custom.id).length, 29);
  await ui.click("Editar Especial");
  await ui.submit({ mensual_centavos:"100.99", INVENTARIO:true, cajas:"3", prueba_dias:"12" });
  const after = api.obtenerCatalogoControl();
  assert.deepEqual(after.planes.slice(0,3), before.planes.slice(0,3));
  assert.equal(after.planes.at(-1).mensual_centavos, 10099);
  assert.equal(after.planes.at(-1).prueba_dias, 12);
  assert.equal(after.asignaciones.filter(a => a.plan_id === custom.id && a.contratado).length, 2);
  api.inicializarControl();
  assert.equal(api.verificarControl().planes, 4);
});

test("la ficha permite tarifa propia cero, herencia, ajuste de módulos y consulta de la matriz", async () => {
  const { api } = fixture();
  api.inicializarControl();
  const owner = api.registrarUsuarioControl({ nombre:"Ada", correo:"ada@example.invalid" });
  api.registrarNegocioControl({
    nombre:"Centro", propietario_id:owner.id, plan_id:api.obtenerCatalogoControl().planes[0].id,
    inicio:"2026-12-01", vencimiento:"2027-01-10",
  });
  const ui = await panel(api);
  await ui.click("Abrir");
  await ui.click("Editar suscripción");
  await ui.submit({ mensual_centavos:"0", usuarios:"3", estado:"prueba", prueba_hasta:"2027-01-02" });
  const row = () => api.obtenerMatrizControl().filas[0];
  assert.equal(row().condiciones.mensual_centavos, 0);
  assert.equal(row().estado, "prueba");
  await ui.click("Editar suscripción");
  await ui.submit({ mensual_centavos:"" });
  assert.equal(row().condiciones.mensual_centavos, 10000);
  await ui.click("Ajustar módulos");
  await ui.submit({ VENTAS:"excluir", NEXO_FISCAL:"incluir" });
  assert.equal(row().funciones.VENTAS.contratado, false);
  assert.equal(row().funciones.NEXO_FISCAL.contratado, true);
  assert.equal(row().funciones.NEXO_FISCAL.habilitado, false);
  await ui.click("Matriz");
  assert.equal(ui.main.all().filter(n => n.tag === "th").length, 30);
  await ui.click("Excluido");
  await ui.submit({ VENTAS:"heredar" });
  assert.equal(row().funciones.VENTAS.contratado, true);
});

test("rechaza códigos repetidos, módulos ajenos y decimales ambiguos sin escribir", async () => {
  const { api, state } = fixture();
  api.inicializarControl();
  const ui = await panel(api);
  const count = state.writes;
  await ui.click("Planes");
  await ui.click("Nuevo plan");
  await ui.submit({ nombre:"Ejemplo", codigo:"BASICO", mensual_centavos:"1.023", VENTAS:true });
  assert.match(ui.editor.textContent, /decimales/);
  await ui.submit({ mensual_centavos:"1" });
  assert.match(ui.editor.textContent, /duplicada/);
  assert.throws(() => api.crearPlanControl({}, ["unknown"]), /módulos válidos/);
  state.active = "";
  assert.throws(() => api.crearPlanControl({}, []), /denegado/);
  assert.equal(state.writes, count);
});
