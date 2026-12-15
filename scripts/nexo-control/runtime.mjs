// Test-only boundary. Run the same .gs files that are copied to Apps Script.
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { readFileSync, readdirSync } from "node:fs";
import vm from "node:vm";

const root = new URL("../../apps-script/", import.meta.url);

export function project(name, services) {
  const directory = new URL(name + "/", root);
  const context = vm.createContext(services);
  for (const file of readdirSync(directory).filter(file => file.endsWith(".gs")).sort()) {
    vm.runInContext(readFileSync(new URL(file, directory), "utf8"), context, { filename: file });
  }
  return context;
}

export function manifest(name) {
  return JSON.parse(readFileSync(new URL(name + "/appsscript.json", root), "utf8"));
}

export function fixture() {
  const owner = "owner@example.invalid";
  const state = {
    owner, active: owner, effective: owner, props: new Map([["NEXO_OWNER_EMAIL", owner]]),
    locked: false, created: 0, reads: 0,
    file: {
      ownedByMe: true, shared: false, trashed: false,
      mimeType: "application/vnd.google-apps.spreadsheet",
    },
  };
  const api = project("nexo-control", {
    Utilities: { getUuid: randomUUID },
    PropertiesService: {
      getScriptProperties: () => ({
        getProperty: key => state.props.get(key) ?? null,
        setProperty: (key, value) => state.props.set(key, value),
      }),
    },
    Session: {
      getActiveUser: () => ({ getEmail: () => state.active }),
      getEffectiveUser: () => ({ getEmail: () => state.effective }),
    },
    LockService: {
      getScriptLock: () => ({
        tryLock: () => {
          if (state.locked) return false;
          state.locked = true;
          return true;
        },
        releaseLock: () => { state.locked = false; },
      }),
    },
    Drive: { Files: { get: id => {
      assert.equal(id, state.id);
      assert.ok(state.locked);
      return state.file;
    } } },
    Sheets: { Spreadsheets: {
      create: book => {
        assert.ok(state.locked);
        state.created++;
        state.book = structuredClone(book);
        state.id = randomUUID();
        if (state.timeout) throw new Error("Tiempo agotado");
        return { spreadsheetId: state.id };
      },
      get: id => {
        assert.ok(state.locked);
        assert.equal(id, state.id);
        state.reads++;
        return structuredClone(state.book);
      },
    } },
  });
  function rows(table) {
    return state.book.sheets.find(s => s.properties.title === table).data[0].rowData;
  }
  return { api, state, rows };
}
