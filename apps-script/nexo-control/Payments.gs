// Integer cents. Splitting the amount avoids multiplying the full value by 10 000.
function commissionCents_(amount, rate) {
  const whole = Math.floor(amount / 10000) * rate;
  return whole + Math.floor(((amount % 10000) * rate + 5000) / 10000);
}

function registrarPagoControl(businessId, subscriptionRevision, fields) {
  return withControl_(false, book => {
    requireFields_(fields, [
      "referencia", "monto_centavos", "fecha", "renovado_hasta", "revision_negocio", "revision_vendedor",
    ]);
    const business = book.tables.NEGOCIOS.find(row => row.id === businessId);
    const sub = book.tables.SUSCRIPCIONES.find(row => row.negocio_id === businessId);
    if (!business || !sub || business.revision !== fields.revision_negocio || sub.revision !== subscriptionRevision) {
      throw new Error("Negocio o suscripción desactualizados. Vuelva a abrir la ficha");
    }
    const seller = book.tables.VENDEDORES.find(row => row.id === business.vendedor_id);
    if ((seller ? seller.revision : null) !== fields.revision_vendedor) {
      throw new Error("La ficha del vendedor cambió. Actualice antes de registrar el pago");
    }
    const today = Utilities.formatDate(new Date(), "America/Managua", "yyyy-MM-dd");
    if (!validField_("positive", fields.monto_centavos)) throw new Error("Importe de pago inválido");
    if (!validDate_(fields.fecha, false) || fields.fecha > today) throw new Error("Fecha de pago inválida o futura");
    if (typeof fields.referencia !== "string" || !validField_("text", fields.referencia.trim())) {
      throw new Error("Indique una referencia de pago válida");
    }
    const reference = fields.referencia.trim();
    if (book.tables.PAGOS.some(p => p.negocio_id === businessId && p.referencia === reference)) {
      throw new Error("Esa referencia de pago ya fue registrada para el negocio");
    }
    const until = fields.renovado_hasta == null ? null : fields.renovado_hasta;
    const payment = insertControl_("PAGOS", {
      negocio_id: businessId, suscripcion_id: sub.id, referencia: reference,
      monto_centavos: fields.monto_centavos, fecha: fields.fecha, renovado_hasta: until,
    });
    const commands = [payment];
    if (until !== null) {
      if (!validDate_(until, false) || until <= sub.vencimiento || until < fields.fecha) {
        throw new Error("La renovación debe ampliar el vencimiento y cubrir la fecha del pago");
      }
      const state = sub.estado === "suspendida" ? "suspendida" : "activa";
      commands.push(reviseControl_("SUSCRIPCIONES", sub.id, sub.revision, { vencimiento: until, estado: state }));
    }
    const eligible = seller && seller.estado === "activo" &&
      book.tables.USUARIOS.some(u => u.id === seller.usuario_id && u.estado !== "suspendido");
    const fee = eligible ? commissionCents_(fields.monto_centavos, seller.comision_pb) : 0;
    if (fee > 0) {
      commands.push(insertControl_("COMISIONES", {
        negocio_id: businessId, vendedor_id: seller.id, pago_id: payment.id,
        comision_pb: seller.comision_pb, monto_centavos: fee, estado: "pendiente",
      }));
    }
    commitControl_(book, businessId, commands);
    return { pago_id: payment.id, comision_centavos: fee, renovado_hasta: until };
  });
}

function resolverComisionControl(businessId, commissionId, revision, status) {
  return withControl_(false, book => {
    const commission = book.tables.COMISIONES.find(c => c.negocio_id === businessId && c.id === commissionId);
    if (!commission || commission.estado !== "pendiente" || !["pagada", "anulada"].includes(status)) {
      throw new Error("Solo se pueden resolver comisiones pendientes de este negocio");
    }
    commitControl_(book, businessId, [reviseControl_("COMISIONES", commissionId, revision, { estado: status })]);
    return { id: commissionId, estado: status };
  });
}

function billingSummary_(tables, matrix) {
  const records = new Map();
  for (const row of matrix.filas) {
    row.pagos = { cantidad: 0, ultima_fecha: null, pendientes: 0 };
    records.set(row.negocio_id, row.pagos);
  }
  for (const p of tables.PAGOS) {
    const summary = records.get(p.negocio_id);
    summary.cantidad++;
    if (!summary.ultima_fecha || p.fecha > summary.ultima_fecha) summary.ultima_fecha = p.fecha;
  }
  for (const c of tables.COMISIONES) {
    if (c.estado === "pendiente") records.get(c.negocio_id).pendientes++;
  }
}
