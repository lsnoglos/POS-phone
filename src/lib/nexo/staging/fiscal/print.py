"""Offline demo PDF renderer. JSON on stdin, PDF on stdout."""
import json
import sys
from textwrap import wrap
from reportlab.pdfgen.canvas import Canvas
from reportlab.lib.units import mm
from reportlab.lib.pagesizes import letter

def money(n):
    return f"{n//100}.{n%100:02d}"

def render(doc, options, output):
    mark = "MUESTRA SIN VALIDEZ FISCAL"
    if doc["watermark"] != mark or doc["config"]["mode"] != "demo":
        raise ValueError("Solo demostración")
    width, height = {"58": (58*mm, 200*mm), "80": (80*mm, 250*mm),
                     "carta": letter, "preimpreso": letter}[options.get("paper", "carta")]
    margin = options.get("margin", 4)*mm
    size = options.get("font", 9)
    align = options.get("align", "left")
    if not 2*mm <= margin <= 8*mm or not 7 <= size <= 12 or align not in ("left","center","right"):
        raise ValueError("Formato inválido")
    pdf = Canvas(output, pagesize=(width,height))
    pdf.setTitle(mark)
    def page():
        pdf.setFont("Helvetica-Bold", 6)
        pdf.drawCentredString(width/2,height-margin-7,mark)
        pdf.drawCentredString(width/2,margin,f"NEXO Fiscal · {pdf.getPageNumber()}")
        pdf.setFont("Courier",size)
        return height-margin-24
    y = page()
    def line(value):
        nonlocal y
        for part in wrap(str(value),int((width-2*margin)/(size*.61))):
            if y < margin+18:
                pdf.showPage()
                y = page()
            if align == "center":
                pdf.drawCentredString(width/2,y,part)
            elif align == "right":
                pdf.drawRightString(width-margin,y,part)
            else:
                pdf.drawString(margin,y,part)
            y -= size*1.35
    c, d = doc["config"], doc["input"]
    if options.get("copy"):
        line("REIMPRESIÓN")
    line(options.get("header",""))
    line(c["name"])
    for field in ("ruc","address","phone","authorization"):
        if c.get(field):
            line(field+" "+c[field])
    line(f'{c["branch"]} / {doc["kind"]} {c["series"]}-{doc["number"]}')
    line(doc["date"])
    line("Cliente "+d["customer"])
    line("Usuario "+d["user"])
    if d.get("original"):
        line(d["original"]+" "+d["reason"])
    for item in doc["lines"]:
        line(item["name"])
        qty = item["milli"]
        line(f'{qty//1000}.{qty%1000:03d} x {money(item["unit"])} = {money(item["total"])}')
        line(f'Desc. {money(item["discount"])} IVA {money(item["vat"])}')
    for label,k in [("Bruto","gross"),("Descuento","discount"),("Neto","net"),("IVA","vat"),("TOTAL","total")]:
        line(f'{label} {d["currency"]} {money(doc["totals"][k])}')
    line("Pago "+d.get("payment","sin indicar"))
    line("Vuelto "+money(d.get("change",0)))
    line(options.get("footer",""))
    pdf.save()

if __name__ == "__main__":
    request=json.load(sys.stdin)
    render(request["doc"],request["options"],sys.stdout.buffer)
