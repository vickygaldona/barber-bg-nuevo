import { describe, expect, it } from "vitest";
import {
  MAX_BOOKINGS_PER_HOUR,
  MAX_PIN_FAILS,
  bookedTimes,
  checkPin,
  createTurno,
  findRedisEnv,
  listTurnos,
  setTurnoStatus,
  type KV,
} from "@/lib/turnos-store";

// Jueves 15/10/2026 12:00 en Mendoza
const NOW = new Date("2026-10-15T15:00:00Z");

function memoryKV(): KV & { data: Map<string, unknown> } {
  const data = new Map<string, unknown>();
  const hash = (k: string) => {
    if (!data.has(k)) data.set(k, new Map<string, string>());
    return data.get(k) as Map<string, string>;
  };
  return {
    data,
    get: async (k) => (data.get(k) as string | undefined) ?? null,
    setNX: async (k, v) => (data.has(k) ? false : (data.set(k, v), true)),
    del: async (k) => void data.delete(k),
    hget: async (k, f) => hash(k).get(f) ?? null,
    hset: async (k, f, v) => void hash(k).set(f, v),
    hvals: async (k) => [...hash(k).values()],
    incr: async (k) => {
      const n = Number(data.get(k) ?? 0) + 1;
      data.set(k, String(n));
      return n;
    },
  };
}

const VALID = {
  mode: "local",
  service: "corte",
  date: "2026-10-15",
  time: "16:00",
  name: "Juan Pérez",
  phone: "260 420-3037",
  address: "",
  coords: null,
};

describe("turnos (base de datos)", () => {
  it("una reserva tacha el horario al instante y no se puede pisar", async () => {
    const kv = memoryKV();
    const first = await createTurno(kv, VALID, NOW, "1.1.1.1");
    expect(first.ok).toBe(true);
    expect(await bookedTimes(kv, "2026-10-15")).toEqual(["16:00"]);
    expect(await createTurno(kv, { ...VALID, name: "Otro" }, NOW, "2.2.2.2")).toEqual({ ok: false, error: "taken" });

    const [t] = await listTurnos(kv, "2026-10-15");
    expect(t).toMatchObject({ name: "Juan Pérez", status: "pendiente", service: "Corte", price: 8000, mode: "En el local" });
  });

  it("el precio lo pone el servidor, no el navegador", async () => {
    const kv = memoryKV();
    await createTurno(kv, { ...VALID, mode: "domicilio", service: "corte-perfilado", address: "Calle 123", price: 1 }, NOW, "ip");
    const [t] = await listTurnos(kv, "2026-10-15");
    expect(t.price).toBe(10500);
    expect(t.address).toBe("Calle 123");
  });

  it("rechaza datos inválidos u horarios pasados", async () => {
    const kv = memoryKV();
    expect(await createTurno(kv, { ...VALID, service: "nada" }, NOW, "ip")).toEqual({ ok: false, error: "invalid" });
    expect(await createTurno(kv, { ...VALID, time: "10:00" }, NOW, "ip")).toEqual({ ok: false, error: "invalid" });
    expect(await createTurno(kv, { ...VALID, name: "" }, NOW, "ip")).toEqual({ ok: false, error: "invalid" });
    expect(await createTurno(kv, null, NOW, "ip")).toEqual({ ok: false, error: "invalid" });
  });

  it("frena muchas reservas seguidas desde la misma conexión", async () => {
    const kv = memoryKV();
    // Sábado 17/10: 10, 11, 12 y 15 a 20 hs
    const times = ["10:00", "11:00", "12:00", "15:00", "16:00", "17:00", "18:00", "19:00"];
    const results = [];
    for (const time of times) results.push(await createTurno(kv, { ...VALID, date: "2026-10-17", time }, NOW, "9.9.9.9"));
    expect(results.filter((r) => r.ok)).toHaveLength(MAX_BOOKINGS_PER_HOUR);
    expect(results.at(-1)).toEqual({ ok: false, error: "rate" });
  });

  it("cancelar libera el horario; reactivar solo si sigue libre", async () => {
    const kv = memoryKV();
    const r = await createTurno(kv, VALID, NOW, "a");
    if (!r.ok) throw new Error("no guardó");
    expect(await setTurnoStatus(kv, "2026-10-15", r.id, "confirmado")).toEqual({ ok: true });
    expect(await setTurnoStatus(kv, "2026-10-15", r.id, "cancelado")).toEqual({ ok: true });
    expect(await bookedTimes(kv, "2026-10-15")).toEqual([]);

    const other = await createTurno(kv, { ...VALID, name: "Pedro" }, NOW, "b");
    expect(other.ok).toBe(true);
    expect(await setTurnoStatus(kv, "2026-10-15", r.id, "pendiente")).toEqual({ ok: false, error: "taken" });

    if (!other.ok) return;
    await setTurnoStatus(kv, "2026-10-15", other.id, "cancelado");
    expect(await setTurnoStatus(kv, "2026-10-15", r.id, "confirmado")).toEqual({ ok: true });
    expect(await bookedTimes(kv, "2026-10-15")).toEqual(["16:00"]);
  });

  it("estado inválido o turno inexistente", async () => {
    const kv = memoryKV();
    expect(await setTurnoStatus(kv, "2026-10-15", "x", "borrado")).toEqual({ ok: false, error: "invalid" });
    expect(await setTurnoStatus(kv, "2026-10-15", "x", "confirmado")).toEqual({ ok: false, error: "not-found" });
  });

  it("PIN: exige configurarlo, rechaza el incorrecto y bloquea tras muchos intentos", async () => {
    const kv = memoryKV();
    expect(await checkPin(kv, "123", "123")).toBe("no-pin");
    expect(await checkPin(kv, "482915", undefined)).toBe("no-pin");
    expect(await checkPin(kv, "482915", "482915")).toBe("ok");
    expect(await checkPin(kv, "111111", "482915")).toBe("pin");
    expect(await checkPin(kv, 482915, "482915")).toBe("pin");
    for (let i = 0; i < MAX_PIN_FAILS; i++) await checkPin(kv, "000000", "482915");
    expect(await checkPin(kv, "482915", "482915")).toBe("locked");
  });
});

describe("findRedisEnv", () => {
  it("encuentra las credenciales con o sin prefijo", () => {
    expect(findRedisEnv({ KV_REST_API_URL: "https://a", KV_REST_API_TOKEN: "t" })).toEqual({ url: "https://a", token: "t" });
    expect(findRedisEnv({ turnos_bg_KV_REST_API_URL: "https://b", turnos_bg_KV_REST_API_TOKEN: "u" })).toEqual({ url: "https://b", token: "u" });
    expect(findRedisEnv({ STORAGE_UPSTASH_REDIS_REST_URL: "https://c", STORAGE_UPSTASH_REDIS_REST_TOKEN: "v" })).toEqual({ url: "https://c", token: "v" });
    expect(findRedisEnv({ X_KV_REST_API_URL: "https://d" })).toEqual({ url: "", token: "" });
  });
});
