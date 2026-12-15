function sellerContact_(book, userId) {
  const contact = book.tables.USUARIOS.find(u => u.id === userId);
  if (!contact || contact.estado === "suspendido") throw new Error("Contacto de vendedor no disponible");
  return contact;
}

function activeSeller_(book, sellerId) {
  const seller = book.tables.VENDEDORES.find(s => s.id === sellerId && s.estado === "activo");
  if (!seller) throw new Error("Vendedor inexistente o suspendido");
  sellerContact_(book, seller.usuario_id);
  return seller;
}

function registrarVendedorControl(fields) {
  return withControl_(false, book => {
    requireFields_(fields, ["usuario_id", "comision_pb"]);
    sellerContact_(book, fields.usuario_id);
    const seller = insertControl_("VENDEDORES", { ...fields, estado: "activo" });
    commitControl_(book, null, [seller]);
    return { id: seller.id, revision: 1 };
  });
}

function editarVendedorControl(id, revision, fields) {
  return withControl_(false, book => {
    requireFields_(fields, ["comision_pb", "estado"]);
    const seller = book.tables.VENDEDORES.find(s => s.id === id);
    if (!seller) throw new Error("Vendedor inexistente");
    if (fields.estado === "activo") sellerContact_(book, seller.usuario_id);
    commitControl_(book, null, [reviseControl_("VENDEDORES", id, revision, fields)]);
    return { id, revision: revision + 1 };
  });
}
