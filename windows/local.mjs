import {DatabaseSync} from "node:sqlite";
import {mkdirSync} from "node:fs";
import {join} from "node:path";
import {migrateStock,inventory} from "./stock.mjs";
import {settle} from "./cash.mjs";
import {createInterface} from "node:readline/promises";

const dir=join(process.env.LOCALAPPDATA,"NexoPosLaboratorio","datos");
mkdirSync(dir,{recursive:true});
const db=new DatabaseSync(join(dir,"demo.sqlite"));
migrateStock(db);
const stock=inventory(db,"DEMO");
if(stock.stock("demo")===undefined) stock.add("demo",100000,["NX-DEMO"]);
const input=createInterface({input:process.stdin,output:process.stdout});
try {
  console.log("NEXO POS · MUESTRA SIN VALIDEZ FISCAL");
  if(process.argv.includes("--check")) {
    if(stock.resolve("NX-DEMO")!=="demo" || db.prepare("PRAGMA quick_check").get().quick_check!=="ok")
      throw Error("Base no disponible");
    console.log("SQLite OK");
  } else {
    console.log("Escanee NX-DEMO o pulse Entrar para salir. Solo simulación.");
    for(;;) {
      const raw=await input.question("Código > ");
      if(!raw) break;
      const sku=stock.resolve(raw);
      if(!sku){console.log("Código no registrado");continue;}
      console.log("Unidades",stock.stock(sku)/1000);
      const payment=settle({totalNio:1000,cashUsd:100,buyMicros:36500000,sellMicros:37000000});
      console.log("Ejemplo C$10.00, recibido US$1.00, vuelto C$"+(payment.changeNio/100).toFixed(2));
    }
  }
} finally {input.close();db.close();}
