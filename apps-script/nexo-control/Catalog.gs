// Bootstrap defaults only. Changes to a plan never reapply these bundles.
function defaultCatalog_() {
  return [
    {
      plan: {
        codigo: "BASICO", nombre: "Básico", mensual_centavos: 10000,
        usuarios: 1, cajas: 1, dispositivos: 1, sucursales: 1,
      },
      adds: {
        VENTAS: "Ventas", INVENTARIO: "Inventario", BARRAS: "Códigos de barras", QR: "Códigos QR",
        COMPROBANTES: "Comprobantes internos", CAJA: "Apertura y cierre básico de caja",
        GASTOS: "Gastos", REPORTES_BASICOS: "Reportes básicos",
        RESPALDOS: "Respaldos", RESTAURACION: "Restauración",
      },
    },
    {
      plan: {
        codigo: "COMERCIAL", nombre: "Comercial", mensual_centavos: 15000,
        usuarios: 2, cajas: 3, dispositivos: 1, sucursales: 1,
      },
      adds: {
        EMPLEADOS: "Empleados y permisos", FIADOS: "Fiados y abonos",
        CLIENTES: "Clientes", PROVEEDORES: "Proveedores", COMPRAS: "Compras",
        MULTIMONEDA: "Caja multimoneda", ARQUEO: "Arqueo avanzado",
        PROMOCIONES: "Promociones", MAYOREO: "Mayoreo", COTIZACIONES: "Cotizaciones",
        APARTADOS: "Apartados", RENTABILIDAD: "Reportes de rentabilidad",
      },
    },
    {
      plan: {
        codigo: "PROFESIONAL", nombre: "Profesional", mensual_centavos: 20000,
        usuarios: 3, cajas: 5, dispositivos: 1, sucursales: 2,
      },
      adds: {
        NEXO_FISCAL: "NEXO Fiscal", CONTABILIDAD: "Contabilidad administrativa",
        ESTADOS_FINANCIEROS: "Estados financieros", PRESTAMOS: "Préstamos",
        AUDITORIA_AVANZADA: "Auditoría avanzada", FIDELIZACION: "Fidelización",
        REPORTES_AVANZADOS: "Reportes avanzados",
      },
    },
  ];
}

function checkCatalog_(tables) {
  const versions = tables.VERSIONES.filter(v => v.componente === "catalogo");
  if (!versions.length) return false;
  if (versions.length !== 1 || versions[0].version !== "1" || versions[0].estado !== "vigente") {
    throw new Error("Versión de catálogo incompatible");
  }
  const plans = new Map(tables.PLANES.map(row => [row.codigo, row.id]));
  const modules = new Map(tables.MODULOS.map(row => [row.codigo, row.id]));
  const links = new Set(tables.PLAN_MODULOS.map(row => row.plan_id + "/" + row.modulo_id));
  const defaults = defaultCatalog_();
  for (const { plan } of defaults) {
    for (const { adds } of defaults) {
      for (const code of Object.keys(adds)) {
        if (!links.has(plans.get(plan.codigo) + "/" + modules.get(code))) {
          throw new Error("Catálogo incompleto. Revise sus relaciones");
        }
      }
    }
  }
  return true;
}

function installCatalog_(book) {
  if (!checkCatalog_(book.tables)) {
    if (["PLANES", "MODULOS", "PLAN_MODULOS"].some(table => book.tables[table].length)) {
      throw new Error("Catálogo previo sin versión. Se requiere migración");
    }
    const changes = [];
    const modules = [];
    const plans = [];
    for (const { plan, adds } of defaultCatalog_()) {
      const command = insertControl_("PLANES", { ...plan, prueba_dias: 0, estado: "activo" });
      changes.push(command);
      plans.push(command);
      for (const [codigo, nombre] of Object.entries(adds)) {
        const module = insertControl_("MODULOS", { codigo, nombre, estado_tecnico: "pendiente" });
        changes.push(module);
        modules.push({ id: module.id, firstPlan: plans.length - 1 });
      }
    }
    plans.forEach((plan, position) => {
      for (const module of modules) {
        changes.push(insertControl_("PLAN_MODULOS", {
          plan_id: plan.id, modulo_id: module.id, contratado: position >= module.firstPlan,
        }));
      }
    });
    changes.push(insertControl_("VERSIONES", { componente: "catalogo", version: "1", estado: "vigente" }));
    commitControl_(book, null, changes);
  }
  return controlSummary_(book);
}

function catalogView_(book) {
  return {
    planes: book.tables.PLANES, modulos: book.tables.MODULOS,
    asignaciones: book.tables.PLAN_MODULOS,
  };
}

function obtenerCatalogoControl() {
  return withControl_(false, catalogView_);
}

function requireFields_(fields, allowed) {
  if (!fields || typeof fields !== "object" || Array.isArray(fields) ||
      Object.keys(fields).some(key => !allowed.includes(key))) {
    throw new Error("Campos no permitidos");
  }
}

function editarPlanControl(planId, revision, fields, modules) {
  return withControl_(false, book => {
    const plan = book.tables.PLANES.find(row => row.id === planId);
    if (!plan || plan.revision !== revision) throw new Error("Plan inexistente o revisión obsoleta");
    requireFields_(fields, [
      "nombre", "mensual_centavos", "usuarios", "cajas", "dispositivos", "sucursales", "prueba_dias", "estado",
    ]);
    const changes = [];
    if (Object.keys(fields).length) changes.push(reviseControl_("PLANES", planId, revision, fields));
    for (const patch of modules || []) {
      requireFields_(patch, ["modulo_id", "revision", "contratado"]);
      const link = book.tables.PLAN_MODULOS.find(row =>
        row.plan_id === planId && row.modulo_id === patch.modulo_id);
      if (!link) throw new Error("Asignación de plan inexistente");
      changes.push(reviseControl_("PLAN_MODULOS", link.id, patch.revision, { contratado: patch.contratado }));
    }
    commitControl_(book, null, changes);
    return catalogView_(book);
  });
}

function crearPlanControl(fields, moduleIds) {
  return withControl_(false, book => {
    requireFields_(fields, [
      "codigo", "nombre", "mensual_centavos", "usuarios", "cajas", "dispositivos",
      "sucursales", "prueba_dias", "estado",
    ]);
    const known = new Set(book.tables.MODULOS.map(row => row.id));
    if (!Array.isArray(moduleIds) || !moduleIds.length || new Set(moduleIds).size !== moduleIds.length ||
        moduleIds.some(id => !known.has(id))) throw new Error("Seleccione módulos válidos para el plan");
    const plan = insertControl_("PLANES", fields);
    const links = book.tables.MODULOS.map(row => insertControl_("PLAN_MODULOS", {
      plan_id: plan.id, modulo_id: row.id, contratado: moduleIds.includes(row.id),
    }));
    commitControl_(book, null, [plan, ...links]);
    return { id: plan.id };
  });
}
