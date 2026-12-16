import test from "node:test";
import assert from "node:assert/strict";
import {shortcut,reminderNumber} from "../../src/lib/nexo/shortcuts.ts";
test("atajos sin cobro automático ni repetición",()=>{
  assert.equal(shortcut({key:"F8"}),"review");
  assert.equal(shortcut({key:"F4",altKey:true}),null);
  assert.equal(shortcut({key:"F2",repeat:true}),null);
  assert.equal(shortcut({key:"F4"}),"scan");
});
test("recordatorio admite formato nacional e internacional y rechaza enlaces",()=>{
  assert.equal(reminderNumber("8888-0000"),"50588880000");
  assert.equal(reminderNumber("+505 8888 0000"),"50588880000");
  assert.equal(reminderNumber("88880000?text=x"),null);
  assert.equal(reminderNumber(""),null);
});
