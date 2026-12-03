/**
 * Corre google-apps-script/Code.gs de verdad, con una planilla de Google simulada en memoria.
 * Así se prueba el backend (reservas + panel) sin tener que publicarlo.
 */
import { beforeEach, describe, expect, it } from "vitest";
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";

type Row = unknown[];

function createSandbox(pin: string | null) {
  const rows: Row[] = [];
  const cache = new Map<string, string>();

  const range = (r: number, c: number, nr = 1, nc = 1) => ({
    getValues: () =>
      Array.from({ length: nr }, (_, i) => Array.from({ length: nc }, (_, j) => rows[r - 1 + i]?.[c - 1 + j] ?? "")),
    getValue: () => rows[r - 1]?.[c - 1] ?? "",
    setValues: (vals: unknown[][]) =>
      vals.forEach((v, i) => {
        rows[r - 1 + i] = rows[r - 1 + i] ?? [];
        v.forEach((x, j) => (rows[r - 1 + i][c - 1 + j] = x));
      }),
    setValue: (x: unknown) => {
      rows[r - 1] = rows[r - 1] ?? [];
      rows[r - 1][c - 1] = x;
    },
    setNumberFormat: () => undefined,
    setDataValidation: () => undefined,
  });

  let sheet: Record<string, unknown> | null = null;
  const makeSheet = () => ({
    appendRow: (r: Row) => rows.push([...r]),
    setFrozenRows: () => undefined,
    getLastRow: () => rows.length,
    getRange: range,
  });

  let uuid = 0;
  const sandbox: Record<string, unknown> = {
    SpreadsheetApp: {
      getActiveSpreadsheet: () => ({
        getSheetByName: () => sheet,
        insertSheet: () => (sheet = makeSheet()),
      }),
      newDataValidation: () => ({ requireValueInList: () => ({ build: () => ({}) }) }),
    },
    PropertiesService: { getScriptProperties: () => ({ getProperty: () => pin }) },
    CacheService: {
      getScriptCache: () => ({ get: (k: string) => cache.get(k) ?? null, put: (k: string, v: string) => cache.set(k, v) }),
    },
    LockService: { getScriptLock: () => ({ waitLock: () => undefined, releaseLock: () => undefined }) },
    Utilities: {
      getUuid: () => `00000000-0000-0000-0000-${String(++uuid).padStart(12, "0")}`,
      formatDate: (d: Date) => d.toISOString(),
    },
    ContentService: {
      MimeType: { JSON: "json" },
      createTextOutput: (s: string) => ({ setMimeType: () => JSON.parse(s) }),
    },
  };
  vm.createContext(sandbox);
  vm.runInContext(fs.readFileSync(path.join(__dirname, "../google-apps-script/Code.gs"), "utf8"), sandbox);

  const post = (body: object) =>
    (sandbox.doPost as (e: unknown) => Record<string, unknown>)({ postData: { contents: JSON.stringify(body) } });
  const get = (params: object) => (sandbox.doGet as (e: unknown) => Record<string, unknown>)({ parameter: params });
  return { post, get, rows };
}

// Jueves 15/10/2026: hay turnos de 15:00 a 20:00
const BOOK = {
  action: "book",
  date: "2026-10-15",
  time: "16:00",
  service: "Corte",
  mode: "En el local",
  price: 8000,
  name: "Juan Pérez",
  phone: "260 420-3037",
};

describe("Apps Script: reservas y panel del barbero", () => {
  const PIN = "482915";
  let s: ReturnType<typeof createSandbox>;
  beforeEach(() => {
    s = createSandbox(PIN);
  });

  it("una reserva queda pendiente y tacha el horario al instante", () => {
    expect(s.post(BOOK)).toEqual({ ok: true });
    expect(s.get({ action: "booked", date: "2026-10-15" })).toEqual({ ok: true, booked: ["16:00"] });
    expect(s.post(BOOK)).toEqual({ ok: false, error: "taken" });
  });

  it("el panel lista los turnos del día ordenados por hora", () => {
    s.post({ ...BOOK, time: "18:00", name: "Pedro" });
    s.post(BOOK);
    const res = s.post({ action: "list", pin: PIN, date: "2026-10-15" }) as { ok: boolean; bookings: { time: string; name: string; status: string; id: string }[] };
    expect(res.ok).toBe(true);
    expect(res.bookings.map((b) => [b.time, b.name, b.status])).toEqual([
      ["16:00", "Juan Pérez", "pendiente"],
      ["18:00", "Pedro", "pendiente"],
    ]);
    expect(res.bookings[0].id).toMatch(/^\w{10}$/);
    expect((s.post({ action: "list", pin: PIN, date: "2026-10-16" }) as { bookings: unknown[] }).bookings).toEqual([]);
  });

  it("confirmar mantiene el horario tachado; cancelar lo libera; reactivar lo vuelve a tachar", () => {
    s.post(BOOK);
    const id = (s.post({ action: "list", pin: PIN, date: "2026-10-15" }) as { bookings: { id: string }[] }).bookings[0].id;

    expect(s.post({ action: "status", pin: PIN, id, status: "confirmado" })).toEqual({ ok: true });
    expect(s.get({ action: "booked", date: "2026-10-15" })).toMatchObject({ booked: ["16:00"] });

    expect(s.post({ action: "status", pin: PIN, id, status: "cancelado" })).toEqual({ ok: true });
    expect(s.get({ action: "booked", date: "2026-10-15" })).toMatchObject({ booked: [] });

    expect(s.post({ action: "status", pin: PIN, id, status: "pendiente" })).toEqual({ ok: true });
    expect(s.get({ action: "booked", date: "2026-10-15" })).toMatchObject({ booked: ["16:00"] });
  });

  it("no deja reactivar un turno cancelado si otro ya tomó ese horario", () => {
    s.post(BOOK);
    const id = (s.post({ action: "list", pin: PIN, date: "2026-10-15" }) as { bookings: { id: string }[] }).bookings[0].id;
    s.post({ action: "status", pin: PIN, id, status: "cancelado" });
    expect(s.post({ ...BOOK, name: "Otro" })).toEqual({ ok: true });
    expect(s.post({ action: "status", pin: PIN, id, status: "pendiente" })).toEqual({ ok: false, error: "taken" });
  });

  it("rechaza estados inválidos y turnos inexistentes", () => {
    s.post(BOOK);
    expect(s.post({ action: "status", pin: PIN, id: "x", status: "borrado" })).toEqual({ ok: false, error: "invalid" });
    expect(s.post({ action: "status", pin: PIN, id: "noexiste", status: "cancelado" })).toEqual({ ok: false, error: "not-found" });
  });

  it("sin PIN correcto no muestra ni cambia nada, y bloquea tras varios intentos", () => {
    s.post(BOOK);
    expect(s.post({ action: "list", pin: "000000", date: "2026-10-15" })).toEqual({ ok: false, error: "pin" });
    expect(s.post({ action: "status", date: "2026-10-15", id: "x", status: "cancelado" })).toEqual({ ok: false, error: "pin" });
    for (let i = 0; i < 6; i++) s.post({ action: "list", pin: "111111", date: "2026-10-15" });
    // Con 8 fallos, ni el PIN correcto entra (hasta que pasen 15 minutos)
    expect(s.post({ action: "list", pin: PIN, date: "2026-10-15" })).toEqual({ ok: false, error: "locked" });
  });

  it("si no se configuró un PIN de al menos 6 dígitos, el panel no funciona", () => {
    for (const pin of [null, "1234"]) {
      const t = createSandbox(pin);
      expect(t.post({ action: "list", pin: pin ?? "", date: "2026-10-15" })).toEqual({ ok: false, error: "no-pin" });
    }
  });

  it("a las filas viejas sin ID se les asigna uno al verlas en el panel", () => {
    s.post(BOOK);
    s.rows[1][11] = ""; // como una fila guardada con la versión anterior del script
    const first = (s.post({ action: "list", pin: PIN, date: "2026-10-15" }) as { bookings: { id: string }[] }).bookings[0].id;
    expect(first).toBeTruthy();
    expect(s.rows[1][11]).toBe(first);
  });
});
