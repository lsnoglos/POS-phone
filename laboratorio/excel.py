"""Convert a local XLSX sheet to a tab-separated NEXO inventory preview."""
import sys
import zipfile
from openpyxl import load_workbook

def convert(path):
    with zipfile.ZipFile(path) as archive:
        if sum(f.file_size for f in archive.infolist()) > 16000000:
            raise ValueError("Libro demasiado grande")
    book=load_workbook(path,read_only=True,data_only=False,keep_links=False)
    try:
        sheet=book.worksheets[0]
        if (sheet.max_row or 0)>401 or (sheet.max_column or 0)>16:
            raise ValueError("Hasta 400 productos y 16 columnas")
        result=[]
        for n,row in enumerate(sheet.iter_rows()):
            if n>400 or len(row)>16:
                raise ValueError("Rango excesivo")
            cells=[]
            for cell in row:
                text="" if cell.value is None else str(cell.value)
                if cell.data_type in ("f","e") or any(c in text for c in "\t\r\n"):
                    raise ValueError("Fórmula, error o salto de línea en fila "+str(n+1))
                cells.append(text)
            result.append("\t".join(cells))
        return "\n".join(result)
    finally:
        book.close()

if __name__=="__main__":
    print(convert(sys.argv[1]))
