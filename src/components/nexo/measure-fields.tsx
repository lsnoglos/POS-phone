import {defaults,measures,suggestions,type Measure} from "@/lib/nexo/measure";
import {Field,Select,TextInput,Button} from "./ui";

export function MeasureFields({unit,value,onChange}:{unit:string;value?:Measure;onChange:(unit:string,m:Measure)=>void}) {
  const m=value??defaults(unit);
  const patch=(changes:Partial<Measure>)=>onChange(unit,{...m,...changes});
  const numeric=(label:string,n:number,change:(n:number)=>void)=><Field label={label}>
    <TextInput type="number" min="0" step="any" inputMode="decimal" defaultValue={n} onChange={e=>change(e.target.valueAsNumber)}/>
  </Field>;
  return <details className="rounded-xl border border-line p-3">
    <summary className="min-h-11 cursor-pointer font-medium">Unidad y modalidad de venta · {unit}</summary>
    <datalist id="measure-list">{measures.map(u=><option key={u} value={u}/>)}</datalist>
    <div className="grid gap-3 sm:grid-cols-2">
      <Field label="Unidad base o personalizada"><TextInput list="measure-list" value={unit} onChange={e=>{
        const u=e.target.value;
        onChange(u,{...m,purchase:m.purchase===unit?u:m.purchase});
      }}/></Field>
      <Field label="Al escanear o tocar"><Select value={m.variable?"variable":"fixed"} onChange={e=>{
        const variable=e.target.value==="variable";
        patch({variable,manual:true,precision:variable?3:0,initial:1,selected:0,quick:[]});
      }}><option value="fixed">Agregar cantidad fija</option><option value="variable">Preguntar medida</option></Select></Field>
      {numeric("Cantidad predeterminada",m.initial,initial=>patch({initial}))}
      <Field label="Decimales de la unidad base"><Select value={m.precision} onChange={e=>patch({precision:Number(e.target.value)})}>
        {[0,1,2,3].map(n=><option key={n}>{n}</option>)}</Select></Field>
      {!m.variable && <label className="flex min-h-11 items-center gap-2"><input type="checkbox" checked={m.manual}
        onChange={e=>patch({manual:e.target.checked})}/>Permitir editar en el carrito</label>}
      {m.variable && <Field label="Sugerencias separadas por espacios"><TextInput placeholder={suggestions(unit).join(" ")}
        defaultValue={m.quick.join(" ")} onChange={e=>patch({quick:e.target.value.trim().split(/\s+/).filter(Boolean).map(n=>Number(n.replace(",",".")))})}/></Field>}
    </div>
    <details className="mt-3"><summary className="min-h-11 cursor-pointer">Compras y presentaciones</summary>
      <p className="mb-2 text-sm">El precio de venta principal y la existencia inicial corresponden a una {unit}. Ejemplo de compra: 1 quintal equivale a 100 libras.</p>
      <div className="grid grid-cols-2 gap-2">
        <Field label="Unidad de compra"><TextInput list="measure-list" value={m.purchase} onChange={e=>patch({purchase:e.target.value})}/></Field>
        {numeric("Equivale en "+unit,m.purchaseFactor,purchaseFactor=>patch({purchaseFactor}))}
      </div>
      {m.options.map((p,i)=>{
        const change=(data:Partial<typeof p>)=>patch({options:m.options.map((v,j)=>i===j?{...p,...data}:v)});
        return <fieldset key={i} className="my-2 grid grid-cols-2 gap-2 border-t border-line py-2">
          <legend>Presentación {i+1}</legend>
          <Field label="Unidad de venta"><TextInput list="measure-list" value={p.unit} onChange={e=>change({unit:e.target.value})}/></Field>
          {numeric("Equivale en "+unit,p.factor,factor=>change({factor}))}
          {numeric("Precio de venta",p.price/100,n=>change({price:Math.round(n*100)}))}
          <Field label="Código opcional"><TextInput value={p.code} onChange={e=>change({code:e.target.value.trim()})}/></Field>
          <Button type="button" tone="ghost" onClick={()=>patch({options:m.options.filter((_,j)=>j!==i),selected:0})}>Quitar</Button>
        </fieldset>;
      })}
      <Button type="button" tone="ghost" onClick={()=>patch({options:[...m.options,{unit:"paquete",price:0,code:"",factor:1}]})}>Agregar presentación</Button>
      {m.options.length>0 && <Field label="Venta habitual"><Select value={m.selected} onChange={e=>patch({selected:Number(e.target.value)})}>
        <option value="0">{unit}</option>{m.options.map((p,i)=><option key={i} value={i+1}>{p.unit} × {p.factor}</option>)}</Select></Field>}
    </details>
  </details>;
}
