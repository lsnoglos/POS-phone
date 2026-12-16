import {MeasureFields} from "./measure-fields";
import {validateMeasure,validQty,type Measure} from "@/lib/nexo/measure";
import { parseSheet } from "@/lib/nexo/spreadsheet";
import { internalCode } from "@/lib/nexo/barcodes";
import { useEffect, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import {
  adjustStockFn,
  bulkPriceFn,
  importProductsFn,
  listCategoriesFn,
  listMovementsFn,
  listProductsFn,
  postCountFn,
  saveProductFn,
} from "@/lib/nexo/fns";
import { money } from "@/lib/nexo/money";
import type { Product } from "@/lib/nexo/types";
import { downloadPdf, labelsBlob } from "@/lib/nexo/pdf";
import { useNexo } from "./context";
import { Button, Empty, Field, Modal, PhotoPicker, Select, TextInput, Area } from "./ui";

const empty = {
  name: "",
  description: "",
  category: "",
  subcategory: "",
  brand: "",
  sku: "",
  barcode: "",
  cost: "",
  price: "",
  wholesale: "",
  promo: "",
  promoUntil: "",
  volumeQty: "",
  volumePrice: "",
  minQty: "0",
  unit: "unidad",
  measure:undefined as Measure|undefined,
  expiresOn: "",
  lotCode: "",
  location: "",
  variant: "",
  initialQty: "0",
  taxExempt: false,
  regulated: false,
  active: true,
  favorite: false,
};

function volumeTier(qty: string, price: string) {
  const minQty = Number(qty);
  const priceCents = Math.round(Number(price) * 100);
  if (!qty || !price || !Number.isInteger(minQty) || minQty < 2 || !Number.isFinite(priceCents) || priceCents < 0) return [];
  return [{ minQty, priceCents }];
}

const DRAFT_KEY = "nexo-product-draft";

export function Inventory() {
  const { business, branchId, screen, go } = useNexo();
  const qc = useQueryClient();
  const [editing, setEditing] = useState<Product | null>(null);
  const [form, setForm] = useState(empty);
  const [photo, setPhoto] = useState<string | null>(null);
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [detailsOpen, setDetailsOpen] = useState(false);
  const [createdCount, setCreatedCount] = useState(0);
  const [showPriceTools, setShowPriceTools] = useState(false);
  const [showLabels, setShowLabels] = useState(false);
  const [selectedProducts, setSelectedProducts] = useState<string[]>([]);
  const [labelCopies, setLabelCopies] = useState("1");
  const [paper,setPaper]=useState("letter");
  const [labelName,setLabelName]=useState(true);
  const [labelPrice,setLabelPrice]=useState(true);
  const [linear, setLinear] = useState(false);
  const [labelPhotos, setLabelPhotos] = useState(true);
  const blankRow = () => ({ name: "", cost: "", price: "", qty: "0" });
  const [quickRows, setQuickRows] = useState(() => Array.from({ length: 4 }, blankRow));
  const [quickSaving, setQuickSaving] = useState(false);
  const [draftId, setDraftId] = useState<string | null>(null);
  const [adjustFor, setAdjustFor] = useState<Product | null>(null);
  const [delta, setDelta] = useState("");
  const [reason, setReason] = useState("Ajuste");
  const [csv, setCsv] = useState("nombre,precio,costo,existencia,codigo,categoria,unidad,minimo");
  const [percent, setPercent] = useState("10");
  const [field, setField] = useState<"price" | "wholesale" | "cost">("price");
  const [counts, setCounts] = useState<Record<string, string>>({});
  const products = useQuery({
    queryKey: ["products", business.id, branchId, ""],
    queryFn: () => listProductsFn({ data: { businessId: business.id, branchId, query: "" } }),
  });
  const moves = useQuery({
    queryKey: ["moves", business.id],
    enabled: screen === "movimientos",
    queryFn: () => listMovementsFn({ data: { businessId: business.id } }),
  });
  const categories = useQuery({
    queryKey: ["cats", business.id],
    queryFn: () => listCategoriesFn({ data: { businessId: business.id } }),
  });

  useEffect(() => {
    try {
      const raw = sessionStorage.getItem(DRAFT_KEY);
      if (!raw) return;
      const parsed = JSON.parse(raw) as { form?: typeof empty; photo?: string | null; editingId?: string | null };
      if (!parsed.form || typeof parsed.form.name !== "string") return;
      if (!parsed.form.name && !parsed.photo) return;
      setForm({ ...empty, ...parsed.form });
      setPhoto(parsed.photo ?? null);
      setDraftId(parsed.editingId ?? null);
      setOpen(true);
    } catch {
      /* the draft is only a convenience after the camera returns */
    }
  }, []);

  useEffect(() => {
    if (!draftId || editing) return;
    const found = products.data?.find((product) => product.id === draftId);
    if (found) setEditing(found);
  }, [draftId, editing, products.data]);

  useEffect(() => {
    if (!open) return;
    sessionStorage.setItem(DRAFT_KEY, JSON.stringify({ form, photo, editingId: editing?.id ?? draftId }));
  }, [open, form, photo, editing?.id, draftId]);

  function closeForm() {
    setOpen(false);
    sessionStorage.removeItem(DRAFT_KEY);
  }

  function startNew() {
    setEditing(null);
    setDraftId(null);
    setDetailsOpen(false);
    setCreatedCount(0);
    setForm(empty);
    setPhoto(null);
    setOpen(true);
  }
  function startEdit(product: Product) {
    setDetailsOpen(true);
    setEditing(product);
    setDraftId(product.id);
    setPhoto(product.photo);
    setForm({
      ...empty,
      name: product.name,
      description: product.description,
      category: product.categoryName,
      subcategory: product.subcategory,
      brand: product.brand,
      sku: product.sku,
      barcode: product.barcode,
      cost: (product.costCents / 100).toString(),
      price: (product.priceCents / 100).toString(),
      wholesale: (product.wholesaleCents / 100).toString(),
      promo: product.promoCents == null ? "" : (product.promoCents / 100).toString(),
      promoUntil: product.promoUntil ?? "",
      volumeQty: product.volumePrices[0] ? String(product.volumePrices[0].minQty) : "",
      volumePrice: product.volumePrices[0] ? (product.volumePrices[0].priceCents / 100).toString() : "",
      minQty: String(product.minQty),
      unit: product.unit,
      measure:product.measure,
      expiresOn: product.expiresOn ?? "",
      lotCode: product.lotCode,
      location: product.location,
      variant: product.variantLabel,
      initialQty: "0",
      taxExempt: product.taxExempt,
      regulated: product.regulated,
      active: product.active,
      favorite: product.favorite,
    });
    setOpen(true);
  }

  async function save(keepOpen = false) {
    if (saving) return;
    const price = Math.round(Number(form.price) * 100);
    const cost = Math.round(Number(form.cost || 0) * 100);
    const qty = Number(form.initialQty.replace(",","."));
    try {if(form.measure) validateMeasure(form.unit,form.measure);}
    catch(error){toast.error(error instanceof Error?error.message:"Revise las medidas");return;}
    if (form.name.trim().length < 2 || !form.price.trim() || !Number.isFinite(price) || price < 0 ||
        !Number.isFinite(cost) || cost < 0 || (!editing && (qty!==0 && !validQty(qty)))) {
      toast.error("Ingrese nombre, costo, precio y una cantidad válida");
      return;
    }
    setSaving(true);
    try {
      const result = await saveProductFn({
        data: {
          businessId: business.id, branchId,
          id: editing?.id ?? draftId ?? undefined,
          name: form.name, description: form.description, photo,
          category: form.category, subcategory: form.subcategory, brand: form.brand,
          sku: form.sku, barcode: form.barcode, costCents: cost, priceCents: price,
          wholesaleCents: Math.round(Number(form.wholesale || 0) * 100) || 0,
          promoCents: form.promo ? Math.round(Number(form.promo) * 100) : null,
          promoUntil: form.promoUntil || null,
          volumePrices: volumeTier(form.volumeQty, form.volumePrice),
          taxExempt: form.taxExempt, regulated: form.regulated,
          minQty: Number(form.minQty) || 0, unit: form.unit, measure:form.measure, supplierId: null,
          expiresOn: form.expiresOn || null, lotCode: form.lotCode,
          location: form.location, active: form.active, favorite: form.favorite,
          parentId: null, variantLabel: form.variant,
          initialQty: editing || draftId ? 0 : qty,
        },
      });
      if (!result.ok) { toast.error(result.error); return; }
      toast.success(editing || draftId ? "Producto actualizado" : "Producto registrado");
      void qc.invalidateQueries({ queryKey: ["products", business.id] });
      if (keepOpen && !editing && !draftId) {
        setCreatedCount((count) => count + 1);
        setForm((current) => ({ ...empty, category: current.category, unit: current.unit }));
        setPhoto(null);
        sessionStorage.removeItem(DRAFT_KEY);
        document.getElementById("nexo-quick-product-name")?.focus();
      } else {
        closeForm();
      }
    } catch {
      toast.error("No se pudo confirmar el guardado. Revise Inventario antes de intentarlo otra vez.");
    } finally {
      setSaving(false);
    }
  }

  async function saveQuickRows() {
    if (quickSaving) return;
    const populated = quickRows.filter((row) => row.name.trim() || row.cost || row.price);
    if (!populated.length) { toast.error("Agregue al menos un producto"); return; }
    const rows = populated.map((row) => ({
      name: row.name.trim(), costCents: Math.round(Number(row.cost || 0) * 100),
      priceCents: Math.round(Number(row.price) * 100), qty: Number(row.qty || 0),
      barcode: "", category: "", unit: "unidad", minQty: 0, sku: "",
    }));
    if (rows.some((row) => row.name.length < 2 || !Number.isFinite(row.priceCents) ||
      row.priceCents < 0 || !Number.isFinite(row.costCents) || row.costCents < 0 ||
      !Number.isInteger(row.qty) || row.qty < 0) || populated.some((row) => !row.price.trim())) {
      toast.error("Revise nombres, precios y cantidades de las filas");
      return;
    }
    setQuickSaving(true);
    try {
      const result = await importProductsFn({ data: { businessId: business.id, branchId, rows } });
      if (!result.ok) { toast.error(result.error); return; }
      toast.success(`${result.data} productos registrados`);
      setQuickRows(Array.from({ length: 4 }, blankRow));
      void qc.invalidateQueries({ queryKey: ["products", business.id] });
    } catch {
      toast.error("No se confirmó la carga. Revise el inventario antes de reintentar para evitar duplicados.");
    } finally {
      setQuickSaving(false);
    }
  }

  const [term,setTerm]=useState("");
  const [group,setGroup]=useState("");
  const [low,setLow]=useState(false);
  const catalog=products.data??[];
  const needle=term.trim().toLowerCase();
  const filtered=catalog.filter(p=>(!group||p.categoryName===group)&&(!low||p.stock<=p.minQty)&&
    (!needle||[p.name,p.sku,p.barcode,p.id,...(p.measure?.options??[]).map(o=>o.code)]
      .some(x=>x?.toLowerCase().includes(needle))));
  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-2">
        <h1 className="font-display text-3xl">Inventario</h1>
        <div className="flex flex-wrap gap-2">
          <Button type="button" tone="ghost" onClick={() => go("inventario", "rapido")}>Registro rápido</Button>
          <Button type="button" onClick={startNew}>Nuevo</Button>
        </div>
      </div>
      <div className="flex gap-2 overflow-auto text-sm">
        {[
          ["lista", "Productos"],
          ["rapido", "Registro rápido"],
          ["conteo", "Conteo"],
          ["importar", "Importar"],
          ["movimientos", "Historial"],
        ].map(([key, label]) => (
          <button key={key} type="button" className={`min-h-11 shrink-0 rounded-full px-3 ${screen === key ? "bg-teal text-on-teal" : "bg-surface"}`} onClick={() => go("inventario", key)}>
            {label}
          </button>
        ))}
      </div>
      {screen === "lista" && (
        <>
          <div className="flex flex-wrap gap-2">
            <Button type="button" onClick={() => setShowLabels((value) => !value)}>Generar etiquetas QR o CODE 128</Button>
            <Button type="button" tone="ghost" onClick={() => setShowPriceTools((value) => !value)}>Herramientas de precios</Button>
          </div>
          {showLabels && (
            <div className="card space-y-3 p-3">
              <Field label="Papel de etiquetas"><Select value={paper} onChange={e=>setPaper(e.target.value)}>
                <option value="letter">Carta adhesiva</option>
                <option value="58">Térmico 58 × 50 mm</option>
                <option value="80">Térmico 80 × 50 mm</option>
              </Select></Field>
              <label className="flex gap-2"><input type="checkbox" checked={labelName} onChange={e=>setLabelName(e.target.checked)} /> Mostrar nombre</label>
              <label className="flex gap-2"><input type="checkbox" checked={labelPrice} onChange={e=>setLabelPrice(e.target.checked)} /> Mostrar precio</label>
              <label className="flex gap-2"><input type="checkbox" checked={linear} onChange={e=>setLinear(e.target.checked)} /> CODE 128 interno en lugar de QR</label>
              <label className="flex items-center gap-2 text-sm">
                <input type="checkbox" checked={Boolean(products.data?.length) && selectedProducts.length === products.data?.length}
                  onChange={(event) => setSelectedProducts(event.target.checked ? (products.data ?? []).map((item) => item.id) : [])} />
                Seleccionar todos los productos
              </label>
              <div className="grid grid-cols-2 gap-2">
                <Field label="Copias por producto">
                  <TextInput inputMode="numeric" type="number" min="1" max="50" value={labelCopies} onChange={(event) => setLabelCopies(event.target.value)} />
                </Field>
                <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={labelPhotos} onChange={(event) => setLabelPhotos(event.target.checked)} /> Incluir fotografías</label>
              </div>
              <Button type="button" disabled={!selectedProducts.length || !Number.isInteger(Number(labelCopies)) || Number(labelCopies) < 1 || Number(labelCopies) > 50}
                onClick={() => void downloadPdf(() => labelsBlob({
                  businessName: business.name, currency: business.currency, cols: 2, rows: 5,
                  marginMm: 10, gapX: 2, gapY: 2, showPhoto: !linear && labelPhotos,
                  thermal: paper==="58"?58:paper==="80"?80:undefined,
                  showName: labelName, showPrice: labelPrice, showQr: !linear, showBarcode: linear,
                  showBusiness: true, copies: Number(labelCopies),
                  products: (products.data ?? []).filter((item) => selectedProducts.includes(item.id))
                    .map(item=>linear ? {...item, barcode:internalCode(item.id)} : item),
                }), "etiquetas-nexo-pos.pdf")}>
                Descargar PDF · {selectedProducts.length} productos
              </Button>
            </div>
          )}
          {showPriceTools && <div className="card grid grid-cols-2 gap-2 p-3">
            <Field label="Campo">
              <Select value={field} onChange={(event) => setField(event.target.value as typeof field)}>
                <option value="price">Precio de venta</option>
                <option value="wholesale">Mayoreo</option>
                <option value="cost">Costo</option>
              </Select>
            </Field>
            <Field label="Porcentaje">
              <TextInput value={percent} onChange={(event) => setPercent(event.target.value)} />
            </Field>
            <Button
              type="button"
              className="col-span-2"
              tone="ghost"
              onClick={() => {
                const bps = Math.round(Number(percent) * 100);
                void bulkPriceFn({ data: { businessId: business.id, categoryId: null, field, percentBps: bps } }).then((result) => {
                  if (!result.ok) toast.error(result.error);
                  else {
                    toast.success(`Se actualizaron ${result.data} productos`);
                    void qc.invalidateQueries();
                  }
                });
              }}
            >
              Aplicar cambio de precios
            </Button>
          </div>}
          <div className="grid items-end gap-2 md:grid-cols-[2fr_1fr_auto]">
            <Field label="Buscar o leer código"><TextInput type="search" value={term} onChange={e=>setTerm(e.target.value)}
              placeholder="Producto, SKU o presentación" /></Field>
            <Field label="Categoría"><select className="min-h-11 w-full rounded-xl bg-surface px-3" value={group} onChange={e=>setGroup(e.target.value)}>
              <option value="">Todas</option>
              {[...new Set(catalog.map(p=>p.categoryName).filter(Boolean))].sort().map(x=><option key={x}>{x}</option>)}
            </select></Field>
            <label className="flex min-h-11 items-center gap-2"><input type="checkbox" checked={low} onChange={e=>setLow(e.target.checked)}/>Por reponer</label>
          </div>
          <p role="status">{products.isPending?"Cargando inventario…":products.isError?"No se pudo consultar el inventario":filtered.length+" de "+catalog.length+" productos"}</p>
          {products.isSuccess && !filtered.length && <Empty title="Sin productos" body={catalog.length?"Revise los filtros o el código.":"Registre su primer producto."}/>}
          {filtered.map((product) => (
            <article key={product.id} className="card p-3">
              <div className="flex gap-3">
                {showLabels && <input type="checkbox" aria-label={`Seleccionar ${product.name}`} checked={selectedProducts.includes(product.id)}
                  onChange={(event) => setSelectedProducts((selected) => event.target.checked
                    ? [...selected, product.id] : selected.filter((id) => id !== product.id))} />}
                {product.photo && <img loading="lazy" src={product.photo} alt="" className="h-16 w-16 rounded-xl object-cover" />}
                <div className="min-w-0 flex-1">
                  <p className="font-semibold">{product.name}</p>
                  <p className="text-sm text-muted">
                    {money(product.priceCents, business.currency)} · costo {money(product.costCents, business.currency)} · hay {product.stock} {product.unit}
                    {product.stock<=product.minQty && <strong className="text-clay"> · Reponer</strong>}
                    {product.barcode ? ` · ${product.barcode}` : ""}
                  </p>
                  <p className="text-xs text-muted">Etiqueta QR disponible · {product.sku || "Código interno"}</p>
                </div>
              </div>
              <div className="mt-2 flex gap-2">
                <Button type="button" tone="ghost" onClick={() => startEdit(product)}>
                  Editar
                </Button>
                <Button type="button" tone="ghost" onClick={() => setAdjustFor(product)}>
                  Ajustar
                </Button>
                <Button
                  type="button"
                  tone="ghost"
                  onClick={() =>
                    void downloadPdf(
                      () =>
                        labelsBlob({
                          businessName: business.name,
                          currency: business.currency,
                          cols: 3,
                          rows: 8,
                          marginMm: 10,
                          gapX: 2,
                          gapY: 2,
                          showPhoto: false,
                          showName: true,
                          showPrice: true,
                          showQr: true,
                          showBarcode: Boolean(product.barcode),
                          showBusiness: true,
                          copies: 1,
                          products: [product],
                        }),
                      `${product.name}.pdf`,
                    )
                  }
                >
                  QR
                </Button>
              </div>
            </article>
          ))}
        </>
      )}
      {screen === "rapido" && (
        <section className="space-y-3">
          <p className="text-sm text-muted">Registre varios productos de una vez. Los precios están en {business.currency}. Para añadir fotografías o más detalles, edite luego el producto.</p>
          {quickRows.map((row, index) => (
            <div key={index} className="card space-y-2 p-3">
              <div className="flex items-center justify-between">
                <strong>Producto {index + 1}</strong>
                <Button type="button" tone="ghost" disabled={quickRows.length === 1}
                  onClick={() => setQuickRows((rows) => rows.filter((_, i) => i !== index))}>Quitar</Button>
              </div>
              <Field label="Nombre"><TextInput value={row.name} onChange={(event) => setQuickRows((rows) => rows.map((r, i) => i === index ? { ...r, name: event.target.value } : r))} /></Field>
              <div className="grid grid-cols-3 gap-2">
                {(["cost", "price", "qty"] as const).map((key) => (
                  <Field key={key} label={key === "cost" ? "Costo" : key === "price" ? "Venta" : "Cantidad"}>
                    <TextInput inputMode={key === "qty" ? "numeric" : "decimal"} value={row[key]} onChange={(event) =>
                      setQuickRows((rows) => rows.map((r, i) => i === index ? { ...r, [key]: event.target.value } : r))} />
                  </Field>
                ))}
              </div>
            </div>
          ))}
          <Button type="button" tone="ghost" onClick={() => setQuickRows((rows) => [...rows, blankRow()])}>+ Agregar fila</Button>
          <Button type="button" disabled={quickSaving} onClick={() => void saveQuickRows()}>
            {quickSaving ? "Registrando…" : "Guardar todos"}
          </Button>
        </section>
      )}
      {screen === "movimientos" && (
        <div className="space-y-2">
          {(moves.data ?? []).map((row) => (
            <div key={row.id} className="card px-3 py-2 text-sm">
              <p className="font-medium">{row.name}</p>
              <p className="text-muted">
                {row.qty > 0 ? "+" : ""}
                {row.qty} · {row.reason} · {row.branchName}
              </p>
            </div>
          ))}
          {moves.isSuccess && moves.data.length === 0 && <Empty title="Sin movimientos" body="Las ventas, compras y ajustes aparecerán aquí." />}
        </div>
      )}
      {screen === "importar" && (
        <div className="space-y-2">
          <p className="text-sm text-muted">Pegue filas de Excel o CSV con nombre,precio,costo,existencia,codigo,categoria,unidad,minimo. Use texto para conservar ceros iniciales del código y precios en la moneda del negocio.</p>
          <input type="file" accept=".tsv,.csv,.txt" aria-label="Seleccionar archivo de inventario"
            onChange={async event=>{
              const file=event.target.files?.[0];
              if(!file) return;
              setCsv("");
              try {
                if(file.size>1000000) throw Error("Archivo demasiado grande");
                const text=await file.text();
                const rows=parseSheet(text);
                setCsv(text);
                toast.success(rows.length+" productos para revisar");
              } catch(error) { toast.error(error instanceof Error?error.message:"No se pudo abrir el archivo"); }
            }}/>
          <Area value={csv} onChange={(event) => setCsv(event.target.value)} />
          <Button
            type="button"
            onClick={() => {
              let rows;
              try { rows=parseSheet(csv); }
              catch(error) { toast.error(error instanceof Error?error.message:"Revise los datos"); return; }
              void importProductsFn({ data: { businessId: business.id, branchId, rows } }).then((result) => {
                if (!result.ok) toast.error(result.error);
                else {
                  toast.success(`Se importaron ${result.data} productos`);
                  void qc.invalidateQueries();
                }
              });
            }}
          >
            Importar
          </Button>
        </div>
      )}
      {screen === "conteo" && (
        <div className="space-y-2">
          <p className="text-sm text-muted">Escriba la existencia física. Al confirmar, solo se ajustan las diferencias y queda el motivo “Conteo físico”.</p>
          {(products.data ?? []).map((product) => (
            <label key={product.id} className="card flex items-center justify-between gap-3 px-3 py-2 text-sm">
              <span>
                {product.name}
                <span className="block text-muted">Sistema: {product.stock}</span>
              </span>
              <TextInput className="max-w-24" inputMode="decimal" value={counts[product.id] ?? ""} placeholder={String(product.stock)} onChange={(event) => setCounts((curr) => ({ ...curr, [product.id]: event.target.value }))} />
            </label>
          ))}
          <Button
            type="button"
            onClick={() => {
              const lines = Object.entries(counts)
                .filter(([, value]) => value !== "")
                .map(([productId, value]) => ({ productId, counted: Number(value.replace(",",".")) }));
              void postCountFn({ data: { businessId: business.id, branchId, lines } }).then((result) => {
                if (!result.ok) toast.error(result.error);
                else {
                  toast.success(`Ajustes aplicados: ${result.data}`);
                  setCounts({});
                  void qc.invalidateQueries();
                }
              });
            }}
          >
            Confirmar conteo
          </Button>
        </div>
      )}
      <Modal open={open} title={editing || draftId ? "Editar producto" : "Nuevo producto"} onClose={closeForm}>
        <div className="space-y-3">
          {createdCount > 0 && <p className="rounded-xl bg-teal-soft px-3 py-2 text-sm">Registrados en esta sesión: {createdCount}</p>}
          <Field label="Nombre del producto (obligatorio)">
            <TextInput id="nexo-quick-product-name" autoFocus value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} />
          </Field>
          <div>
            <p className="mb-1 text-sm text-muted">Fotografía opcional</p>
            <PhotoPicker value={photo} onChange={setPhoto} />
          </div>
          <div className="grid grid-cols-2 gap-2">
            <Field label="Precio proveedor"><TextInput inputMode="decimal" value={form.cost} onChange={(event) => setForm({ ...form, cost: event.target.value })} /></Field>
            <Field label="Precio venta"><TextInput inputMode="decimal" value={form.price} onChange={(event) => setForm({ ...form, price: event.target.value })} /></Field>
          </div>
          <MeasureFields key={editing?.id??createdCount} unit={form.unit} value={form.measure} onChange={(unit,measure)=>setForm({...form,unit,measure})}/>
          {!editing && !draftId && (
            <Field label={"Cantidad inicial · "+form.unit}><TextInput inputMode="decimal" value={form.initialQty}
              onChange={(event) => setForm({ ...form, initialQty: event.target.value })} /></Field>
          )}
          {editing && <p className="text-sm text-muted">Para cambiar existencias utilice «Ajustar» en el inventario.</p>}
          <button type="button" className="flex min-h-11 w-full items-center justify-between rounded-xl bg-paper px-3 font-medium"
            aria-expanded={detailsOpen} onClick={() => setDetailsOpen((value) => !value)}>
            Más detalles <span aria-hidden="true">{detailsOpen ? "−" : "+"}</span>
          </button>
          {detailsOpen && (
            <div className="space-y-3">
              <Field label="Descripción"><Area value={form.description} onChange={(event) => setForm({ ...form, description: event.target.value })} /></Field>
              <div className="grid grid-cols-2 gap-2">
                <Field label="Categoría"><TextInput list="cats" value={form.category} onChange={(event) => setForm({ ...form, category: event.target.value })} /></Field>
                <datalist id="cats">{(categories.data ?? []).map((cat) => <option key={cat.id} value={cat.name} />)}</datalist>
                <Field label="Subcategoría"><TextInput value={form.subcategory} onChange={(event) => setForm({ ...form, subcategory: event.target.value })} /></Field>
                <Field label="Marca"><TextInput value={form.brand} onChange={(event) => setForm({ ...form, brand: event.target.value })} /></Field>
                <Field label="SKU"><TextInput value={form.sku} onChange={(event) => setForm({ ...form, sku: event.target.value })} /></Field>
                <Field label="Código de barras"><TextInput value={form.barcode} onChange={(event) => setForm({ ...form, barcode: event.target.value })} /></Field>
                <Field label="Variante"><TextInput value={form.variant} onChange={(event) => setForm({ ...form, variant: event.target.value })} /></Field>
                <Field label="Mayoreo"><TextInput inputMode="decimal" value={form.wholesale} onChange={(event) => setForm({ ...form, wholesale: event.target.value })} /></Field>
                <Field label="Precio promo"><TextInput inputMode="decimal" value={form.promo} onChange={(event) => setForm({ ...form, promo: event.target.value })} /></Field>
                <Field label="Promo hasta"><TextInput type="date" value={form.promoUntil} onChange={(event) => setForm({ ...form, promoUntil: event.target.value })} /></Field>
                <Field label="Desde unidades"><TextInput inputMode="numeric" value={form.volumeQty} onChange={(event) => setForm({ ...form, volumeQty: event.target.value })} /></Field>
                <Field label="Precio por volumen"><TextInput inputMode="decimal" value={form.volumePrice} onChange={(event) => setForm({ ...form, volumePrice: event.target.value })} /></Field>
                <Field label="Mínimo"><TextInput inputMode="numeric" value={form.minQty} onChange={(event) => setForm({ ...form, minQty: event.target.value })} /></Field>
                <Field label="Vence"><TextInput type="date" value={form.expiresOn} onChange={(event) => setForm({ ...form, expiresOn: event.target.value })} /></Field>
                <Field label="Lote"><TextInput value={form.lotCode} onChange={(event) => setForm({ ...form, lotCode: event.target.value })} /></Field>
                <Field label="Ubicación"><TextInput value={form.location} onChange={(event) => setForm({ ...form, location: event.target.value })} /></Field>
              </div>
              <label className="flex min-h-11 items-center gap-2 text-sm"><input type="checkbox" checked={form.taxExempt} onChange={(event) => setForm({ ...form, taxExempt: event.target.checked })} /> Exento de impuesto</label>
              <label className="flex min-h-11 items-center gap-2 text-sm"><input type="checkbox" checked={form.regulated} onChange={(event) => setForm({ ...form, regulated: event.target.checked })} /> Producto sujeto a control</label>
              <label className="flex min-h-11 items-center gap-2 text-sm"><input type="checkbox" checked={form.active} onChange={(event) => setForm({ ...form, active: event.target.checked })} /> Activo</label>
              <label className="flex min-h-11 items-center gap-2 text-sm"><input type="checkbox" checked={form.favorite} onChange={(event) => setForm({ ...form, favorite: event.target.checked })} /> Favorito en caja</label>
              {business.businessType === "farmacia" && <p className="text-sm text-muted">Registre lotes y vencimientos. Los productos vencidos no se venden.</p>}
            </div>
          )}
          <div className="grid grid-cols-2 gap-2">
            {!editing && !draftId && <Button type="button" disabled={saving} tone="ghost" onClick={() => void save(true)}>Guardar y otro</Button>}
            <Button type="button" disabled={saving} onClick={() => void save(false)}>{saving ? "Guardando…" : "Guardar y cerrar"}</Button>
          </div>
        </div>
      </Modal>
      <Modal open={Boolean(adjustFor)} title="Ajuste de existencia" onClose={() => setAdjustFor(null)}>
        {adjustFor && (
          <div className="space-y-3">
            <p className="text-sm">{adjustFor.name}. Sistema: {adjustFor.stock}. Use un número negativo para una salida.</p>
            <Field label="Cantidad (+/−)"><TextInput value={delta} onChange={(event) => setDelta(event.target.value)} /></Field>
            <Field label="Motivo"><TextInput value={reason} onChange={(event) => setReason(event.target.value)} /></Field>
            <Button
              type="button"
              onClick={() => {
                void adjustStockFn({
                  data: { businessId: business.id, branchId, productId: adjustFor.id, qtyDelta: Number(delta.replace(",",".")), reason, note: "" },
                }).then((result) => {
                  if (!result.ok) toast.error(result.error);
                  else {
                    toast.success(`Nueva existencia: ${result.data}`);
                    setAdjustFor(null);
                    setDelta("");
                    void qc.invalidateQueries();
                  }
                });
              }}
            >
              Confirmar ajuste
            </Button>
          </div>
        )}
      </Modal>
    </div>
  );
}
