import JsBarcode from "jsbarcode";
import {internalCode,decodeInternal} from "../src/lib/nexo/barcodes.ts";
import {execFileSync} from "node:child_process";
import assert from "node:assert/strict";
import {randomUUID} from "node:crypto";
const id=randomUUID(), code=internalCode(id), target={};
JsBarcode(target,code,{format:"CODE128",displayValue:false});
const bits="0".repeat(20)+target.encodings.map(e=>e.data).join("")+"0".repeat(20);
const decoded=execFileSync("python3",["-c",`
import sys,zxingcpp
from PIL import Image
bits=sys.stdin.read()
raw=bytes(0 if b=="1" else 255 for b in bits for _ in range(3))
img=Image.frombytes("L",(len(raw),100),raw*100)
print(zxingcpp.read_barcode(img).text)
`],{input:bits,encoding:"utf8"}).trim();
assert.equal(decodeInternal(decoded),id);
