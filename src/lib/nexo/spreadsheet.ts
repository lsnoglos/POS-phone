function moneyCell(value:string) {
  if(!/^\d{1,10}([.,]\d{1,2})?$/.test(value)) throw Error("Importe inválido");
  const [whole,fraction=""]=value.split(/[.,]/);
  return Number(whole)*100+Number(fraction.padEnd(2,"0"));
}

function quantity(value:string) {
  if(!/^\d{1,9}$/.test(value)) throw Error("Cantidad entera requerida");
  return Number(value);
}

export function parseSheet(text:string) {
  const lines=text.replace(/^\uFEFF/,"").split(/\r?\n/).filter(line=>line.trim());
  if(lines.length<2 || lines.length>401) throw Error("Incluya encabezados y de 1 a 400 productos");
  const separator=lines[0].includes("\t")?"\t":lines[0].includes(";")?";":",";
  const header=lines[0].split(separator).map(cell=>cell.trim().toLowerCase());
  if(!header.includes("nombre") || !header.includes("precio") || new Set(header).size!==header.length)
    throw Error("Revise las columnas nombre y precio y los encabezados repetidos");
  const seen=new Set<string>();
  return lines.slice(1).map((line,index)=>{
    const cells=line.split(separator).map(cell=>cell.trim());
    const col=(name:string)=>cells[header.indexOf(name)]??"";
    try {
      if(cells.length!==header.length || col("nombre").length<2) throw Error("Revise nombre y columnas");
      const barcode=col("codigo");
      if(barcode && seen.has(barcode)) throw Error("Código repetido en el archivo");
      if(barcode) seen.add(barcode);
      return {name:col("nombre"),priceCents:moneyCell(col("precio")),costCents:moneyCell(col("costo")||"0"),
        qty:quantity(col("existencia")||"0"),barcode,category:col("categoria"),unit:col("unidad")||"unidad",
        minQty:quantity(col("minimo")||"0"),sku:col("sku")};
    } catch(error) {
      throw Error("Fila "+(index+2)+" · "+(error instanceof Error?error.message:"Dato inválido"));
    }
  });
}
