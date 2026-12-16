import test from "node:test";
import assert from "node:assert/strict";
import {parseSheet} from "../../src/lib/nexo/spreadsheet.ts";
import {execFileSync} from "node:child_process";
import {mkdtempSync,rmSync} from "node:fs";
import {tmpdir} from "node:os";

test("libro Excel real convertido e importado con código textual",t=>{
  const dir=mkdtempSync(tmpdir()+"/nexo-");
  t.after(()=>rmSync(dir,{recursive:true}));
  const file=dir+"/sample.xlsx";
  execFileSync("python3",["-c",`import sys,openpyxl
book=openpyxl.Workbook()
book.active.append(["nombre","precio","codigo"])
book.active.append(["Café",12.05,"001"])
book.save(sys.argv[1])`,file]);
  const text=execFileSync("python3",["laboratorio/excel.py",file],{encoding:"utf8"});
  const [row]=parseSheet(text);
  assert.equal(row.priceCents,1205);
  assert.equal(row.barcode,"001");
});
test("inventario valida todo antes de enviar",()=>{
  assert.equal(parseSheet("nombre;precio\nPan;0,05")[0].priceCents,5);
  assert.throws(()=>parseSheet("nombre,precio\nPan,1.005"));
  assert.throws(()=>parseSheet("nombre,precio,codigo\nPan,10,A\nMaiz,5,A"),/repetido/);
  assert.throws(()=>parseSheet("nombre,precio\nPan,-1"));
});
