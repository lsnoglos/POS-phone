import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import test from "node:test";
import { fixture } from "./runtime.mjs";

function sample() {
  const runtime = fixture();
  const { api } = runtime;
  api.inicializarControl();
  const run = operation => api.withControl_(false, operation);
  const insert = api.insertControl_;
  const edit = api.reviseControl_;
  const save = (scope, ...changes) => run(book => api.commitControl_(book, scope, changes));
  const list = scope => run(book => api.businessRecords_(book, scope));
  const person = name => insert("USUARIOS", {
    nombre: name, correo: name.toLowerCase() + "@example.invalid", estado: "pendiente",
  });
  const owner = person("Ana");
  const vendor = person("Luis");
  const seller = insert("VENDEDORES", { usuario_id: vendor.id, comision_pb: 500, estado: "activo" });
  const plan = insert("PLANES", {
    codigo: "TEST", nombre: "Prueba", mensual_centavos: 10000, usuarios: 2, cajas: 1,
    dispositivos: 1, sucursales: 1, prueba_dias: 0, estado: "activo",
  });
  save(null, owner, vendor, seller, plan);
  function store(name) {
    const business = insert("NEGOCIOS", {
      nombre: name, propietario_id: owner.id, estado: "activo", vendedor_id: seller.id,
    });
    const membership = insert("MEMBRESIAS", {
      negocio_id: business.id, usuario_id: owner.id, rol: "owner", estado: "activo",
    });
    const subscription = insert("SUSCRIPCIONES", {
      negocio_id: business.id, plan_id: plan.id, estado: "activa",
      inicio: "2026-12-01", vencimiento: "2026-12-31",
    });
    save(business.id, business, membership, subscription);
    return { id: business.id, membership: membership.id, subscription: subscription.id };
  }
  return { ...runtime, insert, edit, run, save, list, owner, vendor, seller, plan, store };
}

test("dos negocios del mismo propietario conservan ámbitos independientes y usuarios mínimos", () => {
  const { store, save, list, insert, vendor, owner, edit } = sample();
  const a = store("Uno");
  const b = store("Dos");
  save(a.id, insert("MEMBRESIAS", {
    negocio_id: a.id, usuario_id: vendor.id, rol: "custom", estado: "invitado",
    permisos: '["sell","fiscal.reports"]',
  }));
  assert.equal(list(a.id).USUARIOS.length, 2);
  assert.deepEqual(Array.from(list(b.id).USUARIOS, u => u.id), [owner.id]);
  assert.ok(!("google_sub" in list(b.id).USUARIOS[0]));
  assert.ok(list(a.id).AUDITORIA.every(event => event.negocio_id === a.id));
  assert.throws(() => save(b.id, edit("NEGOCIOS", a.id, 1, { estado: "suspendido" })), /incorrecto/);
  assert.throws(() => save(null, edit("NEGOCIOS", a.id, 1, { estado: "suspendido" })), /incorrecto/);
  assert.throws(() => list(randomUUID()), /inexistente/);
});

test("rechaza referencias inexistentes o cruzadas en pagos, comisiones y dispositivos", () => {
  const { store, insert, save, seller, state } = sample();
  const a = store("Uno");
  const b = store("Dos");
  const payment = insert("PAGOS", {
    negocio_id: a.id, suscripcion_id: a.subscription, referencia: "A1",
    monto_centavos: 10000, fecha: "2026-12-03",
  });
  save(a.id, payment);
  const before = structuredClone(state.book);
  const incorrect = [
    insert("PAGOS", { ...payment.fields, negocio_id: b.id }),
    insert("DISPOSITIVOS", {
      negocio_id: b.id, membresia_id: a.membership, huella_sha256: "a".repeat(64),
      plataforma: "android", estado: "activo",
    }),
    insert("COMISIONES", {
      negocio_id: b.id, pago_id: payment.id, vendedor_id: seller.id, comision_pb: 500,
      monto_centavos: 500, estado: "pendiente",
    }),
  ];
  for (const change of incorrect) assert.throws(() => save(b.id, change), /entre negocios/);
  assert.throws(() => save(a.id, insert("PAGOS", {
    ...payment.fields, suscripcion_id: randomUUID(),
  })), /inexistente/);
  assert.throws(() => save(a.id, insert("PAGOS", payment.fields)), /duplicada/);
  assert.deepEqual(state.book, before);
});

test("valida propietario, membresía, fechas reales, importe, permisos, comisión y autorización", () => {
  const { store, insert, save, edit, owner, vendor, seller, state } = sample();
  const a = store("Uno");
  const before = state.writes;
  const invalid = [
    [edit("MEMBRESIAS", a.membership, 1, { estado: "suspendido" }), /propietario/],
    [insert("MEMBRESIAS", {
      negocio_id: a.id, usuario_id: owner.id, rol: "owner", estado: "activo",
    }), /duplicada/],
    [insert("MEMBRESIAS", {
      negocio_id: a.id, usuario_id: vendor.id, rol: "custom", permisos: '["superadmin"]', estado: "activo",
    }), /permisos/],
    [edit("SUSCRIPCIONES", a.subscription, 1, { vencimiento: "2026-02-29" }), /vencimiento/],
    [edit("SUSCRIPCIONES", a.subscription, 1, { estado: "prueba" }), /Período/],
    [edit("SUSCRIPCIONES", a.subscription, 1, { vencimiento: "2026-11-30" }), /Período/],
    [edit("SUSCRIPCIONES", a.subscription, 1, { usuarios: 0 }), /usuarios/],
    [edit("SUSCRIPCIONES", a.subscription, 1, { mensual_centavos: 2.2 }), /centavos/],
    [insert("AUTORIZACIONES_FISCALES", {
      negocio_id: a.id, sucursal: "Central", estado: "verificada",
    }), /fiscal/],
  ];
  for (const [change, reason] of invalid) assert.throws(() => save(a.id, change), reason);
  assert.throws(() => save(null, edit("VENDEDORES", seller.id, 1, { comision_pb: 10001 })), /comision_pb/);
  assert.equal(state.writes, before);
});

test("protege identificadores, vínculos de autenticación, auditoría e historial de cobros", () => {
  const { store, insert, edit, save, owner, list } = sample();
  const a = store("Uno");
  for (const patch of [{ id: randomUUID() }, { google_sub: "client" }, { password: "x" }, { firebase_uid: "x" }]) {
    assert.throws(() => save(null, edit("USUARIOS", owner.id, 1, patch)), /editable/);
  }
  const payment = insert("PAGOS", {
    negocio_id: a.id, suscripcion_id: a.subscription, referencia: "A-1",
    monto_centavos: 5000, fecha: "2026-12-08",
  });
  save(a.id, payment);
  assert.throws(() => save(a.id, edit("PAGOS", payment.id, 1, { monto_centavos: 15 })), /protegido/);
  const audit = list(a.id).AUDITORIA[0];
  assert.throws(() => save(a.id, edit("AUDITORIA", audit.id, 1, { campos: "x" })), /permitido/);
});

test("un lote fallido no deja efectos y una revisión obsoleta no pisa el cambio posterior", () => {
  const { store, save, list, edit, state } = sample();
  const a = store("Uno");
  const before = structuredClone(state.book);
  const count = state.writes;
  const change = edit("NEGOCIOS", a.id, 1, { nombre: "=NOMBRE()" });
  state.rejectBatch = true;
  assert.throws(() => save(a.id, change), /rechazado/);
  assert.equal(state.locked, false);
  assert.deepEqual(state.book, before);
  state.rejectBatch = false;
  save(a.id, change);
  assert.throws(() => save(a.id, change), /Conflicto/);
  const after = list(a.id);
  assert.equal(after.NEGOCIOS[0].nombre, "=NOMBRE()");
  assert.equal(after.NEGOCIOS[0].revision, 2);
  assert.equal(after.AUDITORIA.at(-1).campos, "nombre");
  assert.equal(after.AUDITORIA.at(-1).registro_id, a.id);
  assert.equal(after.AUDITORIA.length, 4);
  assert.equal(state.writes, count + 1);
});

test("detecta también relaciones alteradas directamente en la hoja, sin reescritura", () => {
  const { store, rows, api, state } = sample();
  store("Uno");
  const count = state.writes;
  rows("MEMBRESIAS")[1].values[2] = api.cell_(randomUUID());
  assert.throws(() => api.inicializarControl(), /Referencia inexistente/);
  assert.equal(state.writes, count);
});
