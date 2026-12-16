export const dimensions = {
  peso:["libra","kilogramo","gramo","onza","quintal"],
  volumen:["litro","mililitro","galón"],
  longitud:["metro","centímetro","yarda","pie"],
  conteo:["unidad","docena","caja","paquete"],
};
export const measures=Object.values(dimensions).flat();
export type Presentation={unit:string;factor:number;price:number;code:string};
export type Measure={variable:boolean;precision:number;initial:number;manual:boolean;quick:number[];
  purchase:string;purchaseFactor:number;options:Presentation[];selected:number};
export function defaults(unit="unidad"):Measure {
  return {variable:false,precision:0,initial:1,manual:true,quick:[],purchase:unit,purchaseFactor:1,options:[],selected:0};
}
export function milli(value:number|string) {
  const s=String(value).trim().replace(",",".");
  if(!/^-?\d{1,12}(\.\d{1,3})?$/.test(s)) throw Error("Use un número con hasta tres decimales");
  const [whole,part=""]=s.replace("-","").split(".");
  return (Number(whole)*1000+Number(part.padEnd(3,"0")))*(s.startsWith("-")?-1:1);
}
export function validQty(n:number) {
  try {return milli(n)>0;} catch {return false;}
}
export function exact(n:bigint) {
  if(!Number.isSafeInteger(Number(n))) throw Error("Importe fuera de rango");
  return Number(n);
}
export function rounded(n:bigint,d:bigint) {
  if(n<0n||d<=0n) throw Error("Valor inválido");
  return exact((2n*n+d)/(2n*d));
}
export function amount(price:number,qty:number) {
  if(!Number.isSafeInteger(price)) throw Error("Precio inválido");
  return rounded(BigInt(price)*BigInt(milli(qty)),1000n);
}
export function byValue(cents:number,price:number,precision:number) {
  if(!Number.isInteger(precision)||precision<0||precision>3||!Number.isSafeInteger(cents)||cents<=0||!Number.isSafeInteger(price)||price<=0)
    throw Error("Revise el precio o el importe");
  const scale=10**precision;
  return rounded(BigInt(cents)*BigInt(scale),BigInt(price))/scale;
}
export function baseQty(qty:number,factor:number,precision=3) {
  const q=milli(qty), f=milli(factor);
  if(q<=0||f<=0||q%10**(3-precision)!==0) throw Error("Revise la cantidad y los decimales permitidos");
  const value=BigInt(q)*BigInt(f);
  if(value%1000n) throw Error("La equivalencia exige más de tres decimales");
  return exact(value/1000n)/1000;
}
export const dimension=(unit:string)=>Object.entries(dimensions).find(([,list])=>list.includes(unit.trim().toLowerCase()))?.[0];
export function suggestions(unit:string) {
  if(unit==="mililitro") return [250,500,1000,1500,2000,5000];
  if(unit==="gramo") return [100,250,500,1000];
  if(unit==="litro") return [.25,.5,1,1.5,2,5];
  return dimension(unit)==="longitud"?[.5,1,2,3,5,10]:[.25,.5,1,2,5,10];
}
export function validateMeasure(unit:string,m:Measure) {
  if(!unit.trim()||!Number.isInteger(m.precision)||m.precision<0||m.precision>3||
    !Number.isInteger(m.selected)||m.selected<0||m.selected>m.options.length||m.options.length>12||m.quick.length>12)
    throw Error("Revise las unidades de venta");
  const seen=new Set<string>();
  for(const p of m.options){
    if(!Number.isSafeInteger(p.price)||p.price<0||p.code && seen.has(p.code)) throw Error("Revise precios y códigos");
    if(p.code) seen.add(p.code);
  }
  for(const p of [...m.options,{unit:m.purchase,factor:m.purchaseFactor}]) {
    const a=dimension(unit), b=dimension(p.unit);
    if(!p.unit.trim()||!validQty(p.factor)||a&&b&&a!==b&&a!=="conteo"&&b!=="conteo"||
      p.unit.trim().toLowerCase()===unit.trim().toLowerCase() && p.factor!==1)
      throw Error("Unidad incompatible o equivalencia inválida");
  }
  for(const p of m.options) baseQty(p.factor,1,m.precision);
  const precision=m.selected?0:m.precision;
  baseQty(m.initial,m.options[m.selected-1]?.factor??1,precision);
  for(const q of m.quick) baseQty(q,1,m.precision);
  return m;
}
export type ScaleReading={productId:string;kind:"weight"|"price";value:number};
export interface ScaleAdapter {protocol:string; decode(raw:string):ScaleReading|null}
export function saleQuantity(m:Measure,qty:number,option=0) {
  const pack=m.options[option-1];
  if(option && !pack) throw Error("Presentación no disponible");
  if(!m.manual){
    const step=option===m.selected?m.initial:pack?1:0;
    if(!step || milli(qty)%milli(step))throw Error("Cantidad fija");
  }
  const factor=pack?.factor??1;
  return {factor,base:baseQty(qty,factor,option?0:m.precision),pack};
}
export function consume(stock:number,qty:number,allowNegative=false) {
  const remaining=milli(stock)-milli(qty);
  if(remaining<0&&!allowNegative) throw Error("Existencia insuficiente");
  return remaining/1000;
}
