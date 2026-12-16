// Test-only boundary. Run the same .gs files that are copied to Apps Script.
import assert from "node:assert/strict";
import { randomUUID, createHash, sign } from "node:crypto";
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
    day: "2026-12-15", owner, active: owner, effective: owner, props: new Map([["NEXO_OWNER_EMAIL", owner]]),
    locked: false, created: 0, reads: 0, writes: 0,
    file: {
      ownedByMe: true, shared: false, trashed: false,
      mimeType: "application/vnd.google-apps.spreadsheet",
    },
  };
  const api = project("nexo-control", {
    HtmlService: {
      createTemplateFromFile: name => ({
        evaluate() {
          assert.equal(name, "Index");
          return {
            setTitle(title) { this.title = title; return this; },
            addMetaTag(key, value) { this[key] = value; return this; },
          };
        },
      }),
      createHtmlOutputFromFile: name => ({ getContent: () => name }),
    },
    Utilities: {
      getUuid: randomUUID,
      computeRsaSha256Signature: (text,key) => sign("RSA-SHA256",Buffer.from(text),key),
      DigestAlgorithm: { SHA_256:"sha256" },
      computeDigest: (alg, value) => createHash(alg).update(value).digest(),
      base64EncodeWebSafe: bytes => bytes.toString("base64url"),
      formatDate: (_date, zone, format) => {
        assert.equal(zone, "America/Managua");
        assert.equal(format, "yyyy-MM-dd");
        return state.day;
      },
    },
    PropertiesService: {
      getScriptProperties: () => ({
        getProperty: key => state.props.get(key) ?? null,
        setProperty: (key, value) => state.props.set(key, value),
        deleteProperty: key => state.props.delete(key),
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
      batchUpdate: ({ requests }, id) => {
        assert.ok(state.locked);
        assert.equal(id, state.id);
        const next = structuredClone(state.book);
        for (const { appendCells, updateCells } of requests) {
          const request = appendCells ?? updateCells;
          const sheetId = appendCells ? request.sheetId : request.start.sheetId;
          const grid = next.sheets.find(s => s.properties.sheetId === sheetId).data[0].rowData;
          assert.equal(request.fields, "userEnteredValue");
          if (appendCells) grid.push(...structuredClone(request.rows));
          else {
            assert.equal(request.start.columnIndex, 0);
            assert.ok(request.start.rowIndex > 0 && request.start.rowIndex < grid.length);
            grid[request.start.rowIndex] = structuredClone(request.rows[0]);
          }
        }
        if (state.rejectBatch) throw new Error("Lote rechazado");
        state.book = next;
        state.writes++;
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
