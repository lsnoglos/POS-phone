// Use ExtendedValue, never parse strings as a formula, number or local date.
function cell_(value) {
  if (value === null || value === undefined) return {};
  const type = { string: "stringValue", number: "numberValue", boolean: "boolValue" }[typeof value];
  if (!type) throw new Error("Tipo de celda inválido");
  return { userEnteredValue: { [type]: value } };
}

function value_(cell) {
  const entry = cell && cell.userEnteredValue;
  if (!entry) return null;
  for (const key of ["stringValue", "numberValue", "boolValue"]) {
    if (entry[key] !== undefined) return entry[key];
  }
  throw new Error("No se permiten fórmulas ni valores calculados en Control");
}

function rowData_(columns, record) {
  return { values: columns.map(column => cell_(record[column])) };
}

function createControlBook_(schema, data) {
  const sheets = Object.keys(schema).map((title, index) => {
    const columns = Object.keys(schema[title]);
    const header = columns.map(name => ({
      ...cell_(name),
      userEnteredFormat: {
        backgroundColor: { red: 0.04, green: 0.20, blue: 0.27 },
        textFormat: { bold: true, foregroundColor: { red: 1, green: 1, blue: 1 } },
      },
    }));
    return {
      properties: {
        title, sheetId: index + 1,
        gridProperties: { rowCount: 100, columnCount: columns.length, frozenRowCount: 1 },
      },
      data: [{ rowData: [
        { values: header },
        ...(data[title] || []).map(record => rowData_(columns, record)),
      ] }],
    };
  });
  const book = Sheets.Spreadsheets.create({
    properties: { title: "NEXO Control", timeZone: "America/Managua" }, sheets,
  }, { fields: "spreadsheetId" });
  if (!book.spreadsheetId) throw new Error("No se pudo confirmar la creación del libro");
  return book.spreadsheetId;
}

function requirePrivateBook_(id) {
  const file = Drive.Files.get(id, { fields: "ownedByMe,shared,trashed,mimeType" });
  if (file.ownedByMe !== true || file.shared !== false || file.trashed !== false ||
      file.mimeType !== "application/vnd.google-apps.spreadsheet") {
    throw new Error("Se requiere un libro privado, activo y propio");
  }
}

function readControlBook_(id, schema) {
  requirePrivateBook_(id);
  const book = Sheets.Spreadsheets.get(id, {
    fields: "sheets(properties(sheetId,title),data(rowData(values(userEnteredValue))))",
  });
  const tables = {};
  const sheetIds = {};
  if (!book.sheets || book.sheets.length !== Object.keys(schema).length) {
    throw new Error("Conjunto de tablas incompatible. Revise el libro sin sobrescribirlo");
  }
  for (const sheet of book.sheets) {
    const { title, sheetId } = sheet.properties;
    if (!Object.prototype.hasOwnProperty.call(schema, title) || tables[title]) {
      throw new Error("Tabla inesperada o repetida");
    }
    const columns = Object.keys(schema[title]);
    const grid = sheet.data && sheet.data[0];
    const [header, ...rows] = (grid && grid.rowData) || [];
    const names = (header && header.values || []).map(value_);
    if (JSON.stringify(names) !== JSON.stringify(columns)) {
      throw new Error("Encabezados incompatibles en " + title);
    }
    sheetIds[title] = sheetId;
    const ids = new Set();
    tables[title] = rows.map(row => {
      const values = (row.values || []).map(value_);
      const record = {};
      columns.forEach((name, i) => { record[name] = i < values.length ? values[i] : null; });
      if (values.length > columns.length || !record.id || ids.has(record.id)) {
        throw new Error("Fila inválida o ID repetido en " + title);
      }
      ids.add(record.id);
      return record;
    });
  }
  return { id, tables, sheetIds };
}

// Send edits, inserts and audit rows together. Never clear or rewrite entire sheets.
function persistControl_(book, tables, edits) {
  const requests = edits.map(({ table, position, row }) => ({
    updateCells: {
      start: { sheetId: book.sheetIds[table], rowIndex: position + 1, columnIndex: 0 },
      rows: [rowData_(Object.keys(book.schema[table]), row)],
      fields: "userEnteredValue",
    },
  }));
  for (const [table, rows] of Object.entries(tables)) {
    const added = rows.slice(book.tables[table].length);
    if (!added.length) continue;
    const columns = Object.keys(book.schema[table]);
    requests.push({ appendCells: {
      sheetId: book.sheetIds[table],
      rows: added.map(row => rowData_(columns, row)),
      fields: "userEnteredValue",
    } });
  }
  requirePrivateBook_(book.id);
  Sheets.Spreadsheets.batchUpdate({ requests }, book.id);
}
