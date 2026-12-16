import {useEffect,useRef,useState} from "react";
import {amount,byValue,defaults,milli,saleQuantity,suggestions} from "@/lib/nexo/measure";
import {money,suggestPrice} from "@/lib/nexo/money";
import type {Product} from "@/lib/nexo/types";
import {Button,Field,Select,TextInput} from "./ui";

export type SaleProduct=Omit<Product,"photo"|"description">;
export function QuantityDialog({product:p,initial,option,available,tier,today,currency,close,commit}:{
  product:SaleProduct;initial:number;option:number;available:number|null;tier:string;today:string;currency:string;
  close:()=>void;commit:(qty:number,index:number,price:number)=>void;
}){
  const ref=useRef<HTMLDialogElement>(null);
  const m=p.measure??defaults(p.unit);
  const [index,setIndex]=useState(option);
  const [raw,setRaw]=useState(String(initial));
  const [target,setTarget]=useState<string|null>(null);
  const pack=m.options[index-1];
  const unit=pack?.unit??p.unit;
  const precision=pack?0:m.precision;
  const priceFor=(n:number)=>pack?.price??suggestPrice(p,n,tier,today);
  useEffect(()=>{
    const dialog=ref.current!;
    dialog.showModal();
    dialog.querySelector("input")?.select();
    return ()=>dialog.close();
  },[]);
  let qty=0,price=priceFor(initial),total=0,requested=0,error="";
  try {
    if(target!==null){
      if(!/^\d+([.,]\d{1,2})?$/.test(target.trim())) throw Error("Ingrese un importe con hasta dos decimales");
      requested=milli(target)/10;
    }
    qty=milli(raw)/1000;
    const {base}=saleQuantity(m,qty,index);
    if(available!==null && milli(base)>milli(available)) throw Error("La cantidad supera la existencia disponible");
    price=priceFor(qty);
    total=amount(price,qty);
  } catch(e){error=e instanceof Error?e.message:"Cantidad inválida";}
  return <dialog ref={ref} className="m-auto w-[min(94vw,26rem)] rounded-2xl bg-surface p-4 text-ink backdrop:bg-black/50"
    aria-labelledby="measure-title" onCancel={e=>{e.preventDefault();close();}}>
    <form className="space-y-3" onSubmit={e=>{e.preventDefault();if(!error) commit(qty,index,price);}}>
      <h2 id="measure-title" className="text-xl font-semibold">{p.name}</h2>
      <p>{money(price,currency)} / {unit} · Disponible {available??p.stock} {p.unit}</p>
      {m.options.length>0 && <Field label="Presentación"><Select value={index} onChange={e=>{
        setIndex(Number(e.target.value));setRaw("1");setTarget(null);
      }}><option value={0}>{p.unit}</option>{m.options.map((v,i)=><option key={i} value={i+1}>{v.unit} × {v.factor}</option>)}</Select></Field>}
      <div className="flex gap-2">
        <Button type="button" tone={target===null?undefined:"ghost"} onClick={()=>setTarget(null)}>Cantidad</Button>
        <Button type="button" tone={target!==null?undefined:"ghost"} onClick={()=>setTarget("")}>Por importe</Button>
      </div>
      {target!==null && <Field label="Importe solicitado"><TextInput autoFocus inputMode="decimal" value={target} onChange={e=>{
        const t=e.target.value;setTarget(t);
        try {setRaw(String(byValue(milli(t)/10,priceFor(1),precision)));} catch {setRaw("");}
      }}/></Field>}
      <Field label={(target===null?"Cantidad":"Medida real")+" · "+unit}>
        <TextInput inputMode="decimal" value={raw} onChange={e=>setRaw(e.target.value)} aria-invalid={!!error}/>
      </Field>
      <div className="flex flex-wrap gap-2">{(pack?[1,2,3,5]:m.quick.length?m.quick:suggestions(unit))
        .filter(q=>milli(q)%10**(3-precision)===0).map((q,i)=>
        <button type="button" key={i} className="min-h-11 rounded-xl bg-paper px-3" onClick={()=>setRaw(String(q))}>
          {unit==="litro" && q<1?q*1000+" ml":q+" "+unit}</button>)}</div>
      <div aria-live="polite">{error?<p role="alert">{error}</p>:<>
        <strong className="text-xl tabular-nums">Importe {money(total,currency)}</strong>
        {target!==null && <p>Diferencia {money(total-requested,currency)} · ajuste la medida real. Antes de descuentos generales e impuestos.</p>}
      </>}</div>
      <div className="flex gap-2"><Button type="button" tone="ghost" onClick={close}>Cancelar</Button>
        <Button type="submit" disabled={!!error}>Aceptar</Button></div>
    </form>
  </dialog>;
}
