import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import test from "node:test";
import { fixture } from "./runtime.mjs";

function setup() {
  const runtime = fixture();
  const { api } = runtime;
  api.inicializarControl();
  const { planes, modulos } = api.obtenerCatalogoControl();
  const owner = api.registrarUsuarioControl({ nombre: "Ada", correo: " Ada@Example.Invalid " });
  const registration = {
    nombre: "Centro", propietario_id: owner.id, plan_id: planes[0].id,
    inicio: "2026-12-01", vencimiento: "2026-12-31",
  };
  const create = (fields = {}) => api.registrarNegocioControl({ ...registration, ...fields }).negocio_id;
  const matrix = id => api.obtenerMatrizControl().filas.find(row => row.negocio_id === id);
  const moduleId = code => modulos.find(m => m.codigo === code).id;
  return { ...runtime, planes, owner, create, matrix, moduleId };
}

test("registra contactos pendientes sin vincular credenciales y exige ID para asignar al dueño", () => {
  const { api, owner, create, state } = setup();
  assert.equal(owner.estado, "pendiente");
  const users = api.listarUsuariosControl();
  assert.equal(users[0].correo, "ada@example.invalid");
  assert.ok(!("google_sub" in users[0]));
  const count = state.writes;
  assert.throws(() => api.registrarUsuarioControl({ nombre: "Otra", correo: "ADA@example.invalid" }), /existente/);
  assert.throws(() => api.registrarUsuarioControl({ correo: "a@example.invalid", google_sub: "x" }), /permitidos/);
  assert.throws(() => create({ propietario_id: users[0].correo }), /Propietario/);
  assert.throws(() => create({ plan_id: randomUUID() }), /Plan/);
  assert.throws(() => create({ inicio: "2026-02-30" }), /Fechas/);
  assert.equal(state.writes, count);
  state.active = "another@example.invalid";
  for (const action of [api.listarUsuariosControl, api.obtenerMatrizControl, create]) {
    assert.throws(() => action(), /denegado/);
  }
});

test("crea el negocio con propietario y suscripción en un solo lote, sin duplicar la referencia POS", () => {
  const { api, state, owner, create, matrix } = setup();
  const reference = randomUUID();
  const count = state.writes;
  state.rejectBatch = true;
  assert.throws(() => create({ referencia_pos: reference }), /Lote rechazado/);
  assert.equal(api.obtenerMatrizControl().filas.length, 0);
  state.rejectBatch = false;
  const id = create({ referencia_pos: reference });
  const records = api.obtenerNegocioControl(id);
  assert.equal(records.MEMBRESIAS[0].usuario_id, owner.id);
  assert.equal(records.MEMBRESIAS[0].rol, "owner");
  assert.equal(records.SUSCRIPCIONES[0].negocio_id, id);
  assert.equal(records.AUDITORIA.length, 3);
  assert.equal(matrix(id).usuarios_ocupados, 1);
  assert.equal(matrix(id).condiciones.usuarios, 1);
  assert.throws(() => create({ referencia_pos: reference }), /duplicada/);
  assert.equal(state.writes, count + 1);
});

test("la matriz separa módulos contratados, disponibles y habilitados sin mezclar negocios", () => {
  const { api, create, matrix, planes, moduleId } = setup();
  const a = create();
  const b = create({ nombre: "Sur", plan_id: planes[2].id });
  const original = api.obtenerMatrizControl();
  assert.equal(original.columnas.length, 29);
  assert.equal(original.filas.length, 2);
  assert.equal(Object.keys(original.filas[0].funciones).length, 29);
  assert.equal(matrix(b).condiciones.cajas, 5);
  assert.equal(matrix(b).tope_cajas_simultaneas, 1);
  assert.equal(matrix(b).funciones.NEXO_FISCAL.contratado, true);
  assert.equal(matrix(b).funciones.NEXO_FISCAL.habilitado, false);
  const fiscal = { modulo_id: moduleId("NEXO_FISCAL"), revision: 0, ajuste: "incluir" };
  const ventas = { modulo_id: moduleId("VENTAS"), revision: 0, ajuste: "excluir" };
  const custom = { mensual_centavos: 0, usuarios: 4, cajas: 3, dispositivos: 2, sucursales: 3 };
  api.editarSuscripcionControl(a, 1, custom, [fiscal, ventas]);
  const row = matrix(a);
  assert.deepEqual({ ...row.condiciones }, custom);
  assert.equal(row.funciones.NEXO_FISCAL.en_plan, false);
  assert.equal(row.funciones.NEXO_FISCAL.contratado, true);
  assert.equal(row.funciones.NEXO_FISCAL.disponible, false);
  assert.equal(row.funciones.NEXO_FISCAL.habilitado, false);
  assert.equal(row.funciones.VENTAS.contratado, false);
  assert.deepEqual(matrix(b), original.filas[1]);
  assert.throws(() => api.editarSuscripcionControl(a, 2, { usuarios: 9 }, [fiscal]), /revisión/);
  assert.deepEqual(matrix(a), row);
  api.editarPlanControl(planes[0].id, 1, { mensual_centavos: 12000 });
  assert.equal(matrix(a).condiciones.mensual_centavos, 0);
  api.editarSuscripcionControl(a, 2, { mensual_centavos: null }, [{ ...ventas, revision: 1, ajuste: "heredar" }]);
  api.inicializarControl();
  assert.equal(matrix(a).condiciones.mensual_centavos, 12000);
  assert.equal(matrix(a).funciones.VENTAS.contratado, true);
});

test("prueba inclusiva limitada por vencimiento, con opción explícita de omitirla", () => {
  const { api, state, create, matrix, planes } = setup();
  api.editarPlanControl(planes[0].id, 1, { prueba_dias: 7 });
  const a = create();
  const b = create({ vencimiento: "2026-12-04" });
  const c = create({ prueba_hasta: null });
  assert.equal(matrix(a).prueba_hasta, "2026-12-07");
  assert.equal(matrix(b).prueba_hasta, "2026-12-04");
  assert.equal(matrix(c).estado, "activa");
  state.day = "2026-11-30";
  assert.equal(matrix(a).estado, "pendiente");
  state.day = "2026-12-07";
  assert.equal(matrix(a).estado, "prueba");
  state.day = "2026-12-08";
  assert.equal(matrix(a).estado, "vencida");
  state.day = "2027-01-01";
  assert.equal(matrix(c).estado, "vencida");
  assert.equal(matrix(c).tope_cajas_simultaneas, 0);
});

test("suspender y reactivar no borra historial ni cambia el contrato de otro negocio", () => {
  const { api, create, matrix } = setup();
  const a = create();
  const b = create({ nombre: "Norte" });
  const original = api.obtenerNegocioControl(a);
  api.editarNegocioControl(a, 1, { estado: "suspendido" });
  assert.equal(matrix(a).estado, "suspendida");
  assert.equal(matrix(b).estado, "activa");
  assert.deepEqual(api.obtenerNegocioControl(a).SUSCRIPCIONES, original.SUSCRIPCIONES);
  api.editarNegocioControl(a, 2, { estado: "activo", nombre: "Nueva sede" });
  assert.equal(matrix(a).estado, "activa");
  api.editarSuscripcionControl(a, 1, { estado: "suspendida" });
  assert.equal(matrix(a).tope_cajas_simultaneas, 0);
  const suspended = api.obtenerNegocioControl(a);
  assert.deepEqual(suspended.MEMBRESIAS, original.MEMBRESIAS);
  assert.deepEqual(suspended.AUDITORIA.slice(0, 3), original.AUDITORIA);
  assert.equal(suspended.AUDITORIA.length, 6);
});

test("al reducir el cupo la matriz pide selección y conserva todas las membresías", () => {
  const { api, create, matrix, planes } = setup();
  const a = create({ plan_id: planes[1].id });
  const employee = api.registrarUsuarioControl({ nombre: "Eva", correo: "eva@example.invalid" });
  api.withControl_(false, book => api.commitControl_(book, a, [api.insertControl_("MEMBRESIAS", {
    negocio_id: a, usuario_id: employee.id, rol: "cashier", estado: "activo",
  })]));
  assert.equal(matrix(a).requiere_seleccion, false);
  api.editarSuscripcionControl(a, 1, { plan_id: planes[0].id });
  assert.equal(matrix(a).requiere_seleccion, true);
  assert.equal(matrix(a).usuarios_ocupados, 2);
  assert.ok(api.obtenerNegocioControl(a).MEMBRESIAS.every(row => row.estado === "activo"));
});
