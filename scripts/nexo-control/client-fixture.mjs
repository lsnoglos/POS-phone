// Local unit tests for client logic. This small DOM double does not test CSS or a real browser.
import vm from "node:vm";
import { readFileSync } from "node:fs";
import assert from "node:assert/strict";

class Element {
  constructor(tag) {
    this.tag = tag;
    this.children = [];
    this.dataset = {};
    this.value = "";
  }
  setAttribute(key, value) { this[key] = value; }
  removeAttribute(key) { delete this[key]; }
  append(value) {
    if (this.tag === "select" && !this.children.length) this.value = value.value;
    this.children.push(value);
  }
  replaceChildren(...values) { this.children = values; }
  get textContent() { return this.children.map(c => c instanceof Element ? c.textContent : String(c)).join(""); }
  set textContent(value) { this.children = [value]; }
  showModal() { this.open = true; }
  close() { this.open = false; }
  all() { return [this, ...this.children.flatMap(c => c instanceof Element ? c.all() : [])]; }
  querySelector(selector) {
    return this.all().find(n => n.tag === selector ||
      (selector === "button[type=submit]" && n.type === "submit") ||
      (selector === '[role="alert"]' && n.role === "alert"));
  }
}

export async function panel(api) {
  const file = name => readFileSync(new URL("../../apps-script/nexo-control/" + name + ".html", import.meta.url), "utf8");
  const html = file("Index").replace(/<\?!= panelPart_\('([A-Za-z]+)'\); \?>/g, (_, name) => {
    api.panelPart_(name);
    return file(name);
  });
  assert.doesNotMatch(html, /innerHTML|insertAdjacentHTML|localStorage|sessionStorage|<script src=/);
  const nodes = Object.fromEntries(Array.from(html.matchAll(/ id="(\w+)"/g), m => [m[1], new Element(m[1])]));
  const context = vm.createContext({
    document: { getElementById: id => nodes[id], createElement: tag => new Element(tag) },
    window: { scrollTo() {} },
    FormData: class {
      constructor(form) {
        return form.all().filter(n => n.name && !n.disabled && (n.type !== "checkbox" || n.checked))
          .map(n => [n.name, n.value]);
      }
    },
    google: { script: { run: { withSuccessHandler(ok) {
      return { withFailureHandler(fail) {
        return new Proxy({}, { get: (_, name) => (...args) => {
          assert.match(name, /^[a-zA-Z]+Control$/);
          try { ok(structuredClone(api[name](...structuredClone(args)))); } catch (error) { fail(error); }
        } });
      } };
    } } } },
  });
  const flush = () => new Promise(resolve => setImmediate(resolve));
  for (const match of html.matchAll(/<script>([\s\S]*?)<\/script>/g)) vm.runInContext(match[1], context);
  await flush();
  const { editor, nav, main, message } = nodes;
  const formField = key => editor.all().find(n => n.name === key);
  const click = async label => {
    const area = editor.open ? editor.all() : [...nav.all(), ...main.all()];
    const button = area.find(n => n.tag === "button" && n.textContent === label);
    assert.ok(button && !button.disabled, label + " no disponible");
    button.onclick();
    await flush();
  };
  const submit = async (values = {}) => {
    assert.ok(editor.open);
    for (const [key, value] of Object.entries(values)) {
      const field = formField(key);
      assert.ok(field && !field.disabled, key + " no disponible");
      if (field.type === "checkbox") field.checked = value;
      else field.value = value;
      field.onchange?.();
    }
    editor.querySelector("form").onsubmit({ preventDefault() {} });
    await flush();
  };
  return { main, editor, nav, message, formField, click, submit };
}
