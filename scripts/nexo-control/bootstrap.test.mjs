import test from "node:test";
import assert from "node:assert/strict";
import { fixture, manifest, project } from "./runtime.mjs";

test("crea una sola vez las 16 tablas con vínculos de administrador, auditoría y versión", () => {
  const { api, state, rows } = fixture();
  assert.throws(() => api.verificarControl(), /Inicialice/);
  assert.equal(api.inicializarControl().creado, true);
  const before = structuredClone(state.book);
  assert.equal(api.inicializarControl().creado, false);
  assert.equal(state.created, 1);
  assert.equal(api.verificarControl().tablas, 16);
  assert.deepEqual(state.book, before);
  assert.equal(state.book.properties.timeZone, "America/Managua");
  assert.deepEqual(state.book.sheets.map(sheet => sheet.properties.title), [
    "ADMINISTRADORES", "NEGOCIOS", "USUARIOS", "MEMBRESIAS", "PLANES", "MODULOS",
    "PLAN_MODULOS", "NEGOCIO_MODULOS", "SUSCRIPCIONES", "DISPOSITIVOS", "PAGOS",
    "VENDEDORES", "COMISIONES", "AUTORIZACIONES_FISCALES", "AUDITORIA", "VERSIONES",
  ]);
  for (const sheet of state.book.sheets) {
    const fields = rows(sheet.properties.title)[0].values.map(api.value_);
    assert.equal(fields[0], "id");
    assert.equal(new Set(fields).size, fields.length);
    assert.ok(!fields.some(field => /password|clave|contraseña|token|secret/i.test(field)));
  }
  const adminId = state.props.get("NEXO_CONTROL_ADMIN_ID");
  assert.equal(api.value_(rows("ADMINISTRADORES")[1].values[0]), adminId);
  assert.equal(api.value_(rows("AUDITORIA")[1].values[1]), adminId);
  assert.equal(api.value_(rows("VERSIONES")[1].values[1]), "control");
  assert.equal(state.locked, false);
});

test("sin dueño configurado o sin sesión activa y efectiva del dueño no abre Drive", () => {
  const { api, state } = fixture();
  for (const [active, effective] of [["", state.owner], ["another", state.owner], [state.owner, ""]]) {
    Object.assign(state, { active, effective });
    assert.throws(() => api.inicializarControl(), /denegado/);
  }
  state.effective = state.owner;
  state.props.clear();
  assert.throws(() => api.inicializarControl(), /denegado/);
  assert.equal(state.created + state.reads, 0);
});

test("no escribe al competir por el bloqueo ni duplica un libro tras un fallo ambiguo", () => {
  const { api, state } = fixture();
  state.locked = true;
  assert.throws(() => api.inicializarControl(), /ocupado/);
  assert.ok(state.locked);
  state.locked = false;
  state.timeout = true;
  assert.throws(() => api.inicializarControl(), /agotado/);
  assert.equal(state.locked, false);
  assert.throws(() => api.inicializarControl(), /interrumpida/);
  assert.equal(state.created, 1);
  state.props.set("NEXO_CONTROL_SHEET_ID", state.id);
  assert.equal(api.inicializarControl().creado, false);
});

test("rechaza libros compartidos, ajenos o en papelera antes de leer datos", () => {
  const { api, state } = fixture();
  api.inicializarControl();
  const count = state.reads;
  for (const patch of [{ ownedByMe: false }, { shared: true }, { trashed: true }, { shared: undefined }]) {
    const file = state.file;
    state.file = { ...file, ...patch };
    assert.throws(() => api.verificarControl(), /privado/);
    state.file = file;
  }
  assert.equal(state.reads, count);
  assert.equal(state.locked, false);
});

test("falla sin reparar ni borrar encabezados, versiones o identidades incompatibles", () => {
  for (const [table, r, c, value, error] of [
    ["NEGOCIOS", 0, 1, "otro", /Encabezados/],
    ["VERSIONES", 1, 2, "2", /Versión/],
    ["ADMINISTRADORES", 1, 3, "suspendido", /suspendido/],
  ]) {
    const { api, rows, state } = fixture();
    api.inicializarControl();
    rows(table)[r].values[c] = { userEnteredValue: { stringValue: value } };
    const before = structuredClone(state.book);
    assert.throws(() => api.inicializarControl(), error);
    assert.deepEqual(state.book, before);
    assert.equal(state.locked, false);
  }
});

test("preserva cadenas literales, ceros y falsos, y rechaza fórmulas de la hoja", () => {
  const { api } = fixture();
  for (const value of ["=2+2", "+505", "001", false, 0, null]) {
    assert.equal(api.value_(api.cell_(value)), value);
  }
  assert.throws(() => api.value_({ userEnteredValue: { formulaValue: "=1" } }), /fórmulas/);
});

test("Access API no tiene ámbitos de datos ni otorga acceso con un correo o token arbitrario", () => {
  const control = manifest("nexo-control");
  const access = manifest("nexo-access-api");
  for (const app of [control, access]) {
    assert.deepEqual(app.webapp, { access: "MYSELF", executeAs: "USER_ACCESSING" });
  }
  assert.deepEqual(access.oauthScopes, []);
  assert.deepEqual(control.oauthScopes.map(scope => scope.split("/").pop()), ["userinfo.email", "drive.file"]);
  const api = project("nexo-access-api", {
    ContentService: {
      MimeType: { JSON: "application/json" },
      createTextOutput: content => ({ setMimeType: () => JSON.parse(content) }),
    },
  });
  for (const handler of [api.doGet, api.doPost]) {
    assert.deepEqual(handler({ parameter: { email: "owner@example.invalid", token: "invalid" } }),
      { ok: false, code: "ACCESS_NOT_CONFIGURED" });
  }
});
