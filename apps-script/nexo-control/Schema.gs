// The order is the physical contract. A schema change needs an explicit migration.
// A leading ? denotes an optional value. @TABLE resolves to a permanent UUID.
function controlSchema_() {
  const status = ["activo", "suspendido"];
  const limits = {
    usuarios: "positive", cajas: "positive", dispositivos: "positive", sucursales: "positive",
  };
  const schema = {
    ADMINISTRADORES: { correo: "email", rol: ["superadmin"], estado: status },
    NEGOCIOS: {
      nombre: "text", propietario_id: "@USUARIOS", estado: status,
      vendedor_id: "?@VENDEDORES", referencia_pos: "?text",
    },
    USUARIOS: {
      nombre: "text", correo: "email", estado: ["pendiente", ...status],
      google_sub: "?subject", firebase_uid: "?subject",
    },
    MEMBRESIAS: {
      negocio_id: "@NEGOCIOS", usuario_id: "@USUARIOS",
      rol: ["owner", "admin", "cashier", "inventory", "accountant", "supervisor", "custom"],
      permisos: "?permissions", estado: ["invitado", "revocado", ...status],
    },
    PLANES: {
      codigo: "code", nombre: "text", mensual_centavos: "amount", ...limits,
      prueba_dias: "amount", estado: status,
    },
    MODULOS: {
      codigo: "code", nombre: "text", estado_tecnico: ["pendiente", "validado", "bloqueado"],
    },
    PLAN_MODULOS: { plan_id: "@PLANES", modulo_id: "@MODULOS", contratado: "boolean" },
    NEGOCIO_MODULOS: {
      negocio_id: "@NEGOCIOS", modulo_id: "@MODULOS", ajuste: ["incluir", "excluir", "heredar"],
    },
    SUSCRIPCIONES: {
      negocio_id: "@NEGOCIOS", plan_id: "@PLANES",
      estado: ["prueba", "activa", "suspendida", "vencida"],
      inicio: "date", vencimiento: "date", prueba_hasta: "?date",
      mensual_centavos: "?amount", usuarios: "?positive", cajas: "?positive",
      dispositivos: "?positive", sucursales: "?positive",
    },
    DISPOSITIVOS: {
      negocio_id: "@NEGOCIOS", membresia_id: "?@MEMBRESIAS", huella_sha256: "digest",
      plataforma: ["android", "web", "windows"], estado: status,
    },
    PAGOS: {
      negocio_id: "@NEGOCIOS", suscripcion_id: "@SUSCRIPCIONES", referencia: "text",
      monto_centavos: "positive", fecha: "date", renovado_hasta: "?date",
    },
    VENDEDORES: { usuario_id: "@USUARIOS", comision_pb: "bps", estado: status },
    COMISIONES: {
      negocio_id: "@NEGOCIOS", vendedor_id: "@VENDEDORES", pago_id: "@PAGOS",
      comision_pb: "bps", monto_centavos: "amount", estado: ["pendiente", "pagada", "anulada"],
    },
    AUTORIZACIONES_FISCALES: {
      negocio_id: "@NEGOCIOS", sucursal: "text", version_id: "?@VERSIONES",
      numero: "?text", fecha: "?date", estado: ["pendiente", "verificada", "rechazada", "revocada"],
    },
    AUDITORIA: {
      administrador_id: "@ADMINISTRADORES", negocio_id: "?@NEGOCIOS", accion: "code",
      tabla: "code", registro_id: "uuid", campos: "text",
    },
    VERSIONES: {
      componente: ["control", "catalogo", "access", "web", "android", "windows", "fiscal"],
      version: "text", estado: ["vigente", "retirada"],
    },
  };
  for (const table of Object.keys(schema)) {
    schema[table] = {
      id: "uuid", ...schema[table], revision: "positive", creado_en: "instant", actualizado_en: "instant",
    };
  }
  return schema;
}

function record_(fields, now, id) {
  return Object.assign({}, fields, {
    id: id || Utilities.getUuid(), revision: 1, creado_en: now, actualizado_en: now,
  });
}

function initialControlData_(email, adminId) {
  const now = new Date().toISOString();
  const version = record_({ componente: "control", version: "1", estado: "vigente" }, now);
  return {
    ADMINISTRADORES: [record_({ correo: email, rol: "superadmin", estado: "activo" }, now, adminId)],
    VERSIONES: [version],
    AUDITORIA: [record_({
      administrador_id: adminId, negocio_id: null, accion: "INICIALIZAR", tabla: "VERSIONES",
      registro_id: version.id, campos: "esquema",
    }, now)],
  };
}
