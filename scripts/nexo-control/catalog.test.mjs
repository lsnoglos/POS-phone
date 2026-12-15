import assert from "node:assert/strict";
import test from "node:test";
import { fixture } from "./runtime.mjs";

test("siembra 29 módulos, tres tarifas en centavos y todas las relaciones, incluidas las exclusiones", () => {
  const { api, state } = fixture();
  const summary = api.inicializarControl();
  assert.equal(summary.modulos, 29);
  assert.equal(summary.asignaciones, 87);
  assert.equal(state.writes, 1);
  const { planes, modulos, asignaciones } = api.obtenerCatalogoControl();
  const expected = [
    ["BASICO", 10000, 1, 1, 1], ["COMERCIAL", 15000, 2, 3, 1], ["PROFESIONAL", 20000, 3, 5, 2],
  ];
  assert.deepEqual(Array.from(planes, p => [p.codigo, p.mensual_centavos, p.usuarios, p.cajas, p.sucursales]), expected);
  assert.ok(planes.every(p => p.dispositivos === 1 && p.prueba_dias === 0));
  assert.ok(modulos.every(m => m.estado_tecnico === "pendiente"));
  const codes = new Map(modulos.map(row => [row.id, row.codigo]));
  const required = [
    "VENTAS INVENTARIO BARRAS QR COMPROBANTES CAJA GASTOS REPORTES_BASICOS RESPALDOS RESTAURACION",
    "EMPLEADOS FIADOS CLIENTES PROVEEDORES COMPRAS MULTIMONEDA ARQUEO PROMOCIONES MAYOREO COTIZACIONES APARTADOS RENTABILIDAD",
    "NEXO_FISCAL CONTABILIDAD ESTADOS_FINANCIEROS PRESTAMOS AUDITORIA_AVANZADA FIDELIZACION REPORTES_AVANZADOS",
  ];
  planes.forEach((plan, index) => {
    const links = asignaciones.filter(link => link.plan_id === plan.id);
    assert.equal(links.length, 29);
    assert.deepEqual(new Set(links.filter(link => link.contratado).map(link => codes.get(link.modulo_id))),
      new Set(required.slice(0, index + 1).join(" ").split(" ")));
  });
});

test("cambiar tarifa, cupos y módulos de un plan no altera los demás ni se pierde al reiniciar", () => {
  const { api, state } = fixture();
  api.inicializarControl();
  const before = api.obtenerCatalogoControl();
  const plan = before.planes[0];
  const link = before.asignaciones.find(a => a.plan_id === plan.id && a.contratado);
  const fields = {
    mensual_centavos: 12345, usuarios: 5, cajas: 6, dispositivos: 2, sucursales: 3, prueba_dias: 14,
  };
  const patch = { modulo_id: link.modulo_id, revision: link.revision, contratado: false };
  const result = api.editarPlanControl(plan.id, 1, fields, [patch]);
  assert.equal(state.writes, 2);
  for (const [key, value] of Object.entries(fields)) assert.equal(result.planes[0][key], value);
  assert.equal(result.asignaciones.find(a => a.id === link.id).contratado, false);
  assert.deepEqual(result.planes.slice(1), before.planes.slice(1));
  assert.deepEqual(result.modulos, before.modulos);
  assert.throws(() => api.editarPlanControl(plan.id, 1, fields, []), /obsoleta/);
  assert.throws(() => api.editarPlanControl(plan.id, 2, { usuarios: 2 }, [patch]), /Conflicto/);
  api.inicializarControl();
  assert.equal(state.writes, 2);
  assert.deepEqual(api.obtenerCatalogoControl(), result);
});

test("la API administrativa exige al titular y no permite marcar un módulo como validado", () => {
  const { api, state } = fixture();
  api.inicializarControl();
  const { planes, modulos } = api.obtenerCatalogoControl();
  const plan = planes[0];
  assert.throws(() => api.editarPlanControl(plan.id, 1, { estado_tecnico: "validado" }), /permitidos/);
  assert.throws(() => api.withControl_(false, book => api.commitControl_(book, null, [
    api.reviseControl_("MODULOS", modulos[0].id, 1, { estado_tecnico: "validado" }),
  ])), /validación técnica/);
  state.active = "";
  assert.throws(() => api.obtenerCatalogoControl(), /denegado/);
  assert.throws(() => api.editarPlanControl(plan.id, 1, { usuarios: 4 }), /denegado/);
  assert.equal(state.writes, 1);
});

test("reintentar un lote de instalación fallido no duplica el libro ni las asignaciones", () => {
  const { api, state } = fixture();
  state.rejectBatch = true;
  assert.throws(() => api.inicializarControl(), /Lote rechazado/);
  assert.throws(() => api.verificarControl(), /catálogo/);
  state.rejectBatch = false;
  assert.equal(api.inicializarControl().asignaciones, 87);
  api.inicializarControl();
  assert.equal(state.created, 1);
  assert.equal(state.writes, 1);
});

test("rechaza un catálogo con versión desconocida sin sobrescribir precios ni relaciones", () => {
  const { api, rows, state } = fixture();
  api.inicializarControl();
  rows("VERSIONES")[2].values[2] = structuredClone(api.cell_("otra"));
  const before = structuredClone(state.book);
  assert.throws(() => api.inicializarControl(), /catálogo incompatible/);
  assert.deepEqual(before, state.book);
});
