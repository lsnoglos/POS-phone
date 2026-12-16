// Component integration only. No production session or business data.
import {chromium} from "playwright";
import {createServer} from "vite";
import react from "@vitejs/plugin-react";
import tailwind from "@tailwindcss/vite";
import assert from "node:assert/strict";
import {writeFileSync,mkdirSync,rmSync} from "node:fs";
import {resolve} from "node:path";

const root="measure-check";
mkdirSync(root);
mkdirSync("screens",{recursive:true});
writeFileSync(root+"/index.html",`<!doctype html><html lang="es"><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1"><title>Prueba de venta</title>
<body><main></main><script type="module" src="./main.tsx"></script></body></html>`);
writeFileSync(root+"/main.tsx",`
import React from "react";
import {createRoot} from "react-dom/client";
import "../src/styles.css";
import {QuantityDialog} from "../src/components/nexo/quantity";
import {defaults} from "../src/lib/nexo/measure";
const product={name:"Pollo fresco",stock:8,priceCents:4750,unit:"libra",volumePrices:[],promoCents:null,
  measure:{...defaults("libra"),precision:3,variable:true}};
if(location.search)document.documentElement.classList.add("dark");
createRoot(document.querySelector("main")).render(<QuantityDialog product={product} initial={2.54} option={0}
  available={8} tier="retail" currency="NIO" today="2026-12-16"
  close={()=>document.title="cancel"} commit={(q,i,p)=>document.title=[q,i,p].join("/")}/>);
`);
const server=await createServer({configFile:false,plugins:[react(),tailwind()],resolve:{alias:{"@":resolve("src")}},
  server:{host:"127.0.0.1",port:5184,strictPort:true}});
let browser;
try {
  await server.listen();
  browser=await chromium.launch({channel:"chrome",headless:true});
  for(const touch of [false,true]){
    const page=await browser.newPage({hasTouch:touch,viewport:touch?{width:360,height:740}:{width:1366,height:768}});
    page.on("pageerror",e=>console.error(e));
    await page.goto("http://127.0.0.1:5184/measure-check/"+(touch?"?dark":""));
    const quantity=page.getByRole("textbox").first();
    await quantity.waitFor();
    assert.ok(await quantity.evaluate(el=>el===document.activeElement));
    await quantity.fill("8.001");
    assert.ok(await page.getByRole("button",{name:"Aceptar"}).isDisabled());
    if(touch){
      await page.getByText("Por importe",{exact:true}).tap();
      await page.getByLabel("Importe solicitado").fill("50");
      await page.getByText(/Diferencia/).waitFor();
      await page.getByLabel(/Medida real/).fill("2.12");
    } else await quantity.fill("2.12");
    await page.screenshot({path:"screens/"+(touch?"importe-360":"cantidad-1366")+".png"});
    if(touch)await page.getByText("Aceptar",{exact:true}).tap();
    else await quantity.press("Enter");
    assert.equal(await page.title(),"2.12/0/4750");
    await page.close();
  }
} finally {
  await browser?.close();
  await server.close();
  rmSync(root,{recursive:true});
}
