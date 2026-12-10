/**
 * Turnos guardados en la base de datos de Vercel (Upstash Redis, plan gratis).
 * Solo se usa en el servidor (app/api/...). La lógica no depende de Upstash: recibe un `KV`,
 * así se puede probar con una base en memoria (tests/turnos.test.tsx).
 *
 * Claves:
 *   bg:dia:YYYY-MM-DD        hash  id -> turno (JSON)
 *   bg:slot:YYYY-MM-DD:HH:MM  texto id del turno que ocupa ese horario (se crea con NX: nunca se pisan)
 *   bg:pin-fails             intentos de PIN fallidos (vence a los 15 minutos)
 *   bg:rl:IP                 reservas por IP en la última hora
 */
import { MODES, SERVICES, type ModeId, type ServiceId } from "./config";
import { getModeLabel, getPrice, getService, isValidDateString, validateBooking, type BookingValues } from "./booking";

export interface KV {
  get(key: string): Promise<string | null>;
  /** Guarda solo si la clave no existe. Devuelve true si la guardó. */
  setNX(key: string, value: string): Promise<boolean>;
  del(key: string): Promise<void>;
  hget(key: string, field: string): Promise<string | null>;
  hset(key: string, field: string, value: string): Promise<void>;
  hvals(key: string): Promise<string[]>;
  /** Suma 1 y, si es la primera vez, pone vencimiento. Devuelve el valor nuevo. */
  incr(key: string, ttlSeconds: number): Promise<number>;
}

export type Status = "pendiente" | "confirmado" | "cancelado";
export const STATUSES: Status[] = ["pendiente", "confirmado", "cancelado"];

export type Turno = {
  id: string;
  createdAt: string;
  date: string;
  time: string;
  serviceId: ServiceId;
  service: string;
  modeId: ModeId;
  mode: string;
  price: number | null;
  name: string;
  phone: string;
  address: string;
  coords: string;
  status: Status;
};

export const MAX_PIN_FAILS = 8;
export const PIN_LOCK_SECONDS = 15 * 60;
export const MAX_BOOKINGS_PER_HOUR = 6;

const dayKey = (date: string) => `bg:dia:${date}`;
const slotKey = (date: string, time: string) => `bg:slot:${date}:${time}`;

function parse(raw: string | null): Turno | null {
  if (!raw) return null;
  try {
    return JSON.parse(raw) as Turno;
  } catch {
    return null;
  }
}

const clean = (v: unknown, max = 200) => (typeof v === "string" ? v.trim().slice(0, max) : "");

function newId(): string {
  return crypto.randomUUID().replace(/-/g, "").slice(0, 12);
}

/** Horarios tomados (pendientes o confirmados) de un día. */
export async function bookedTimes(kv: KV, date: string): Promise<string[]> {
  const all = (await kv.hvals(dayKey(date))).map(parse).filter((t): t is Turno => t !== null);
  return all
    .filter((t) => t.status !== "cancelado")
    .map((t) => t.time)
    .sort();
}

export type CreateResult = { ok: true; id: string } | { ok: false; error: "invalid" | "taken" | "rate" };

/** Crea una solicitud "pendiente". El horario queda tomado al instante; si ya estaba tomado, devuelve "taken". */
export async function createTurno(kv: KV, input: unknown, now: Date, ip: string): Promise<CreateResult> {
  const d = (input ?? {}) as Record<string, unknown>;
  const coords = d.coords as { lat?: unknown; lng?: unknown } | null | undefined;
  const values: BookingValues = {
    mode: (MODES.some((m) => m.id === d.mode) ? d.mode : "") as BookingValues["mode"],
    service: (SERVICES.some((s) => s.id === d.service) ? d.service : "") as BookingValues["service"],
    date: clean(d.date, 10),
    time: clean(d.time, 5),
    name: clean(d.name, 80),
    phone: clean(d.phone, 40),
    address: clean(d.address, 200),
    coords:
      coords && typeof coords.lat === "number" && typeof coords.lng === "number" && Number.isFinite(coords.lat + coords.lng)
        ? { lat: coords.lat, lng: coords.lng }
        : null,
  };
  if (Object.keys(validateBooking(values, now)).length > 0 || !values.mode || !values.service) {
    return { ok: false, error: "invalid" };
  }

  // Freno simple contra abusos: pocas reservas por hora desde la misma conexión
  if ((await kv.incr(`bg:rl:${ip}`, 3600)) > MAX_BOOKINGS_PER_HOUR) return { ok: false, error: "rate" };

  const id = newId();
  if (!(await kv.setNX(slotKey(values.date, values.time), id))) return { ok: false, error: "taken" };

  const turno: Turno = {
    id,
    createdAt: now.toISOString(),
    date: values.date,
    time: values.time,
    serviceId: values.service as ServiceId,
    service: getService(values.service)?.name ?? values.service,
    modeId: values.mode as ModeId,
    mode: getModeLabel(values.mode),
    price: getPrice(values.service, values.mode),
    name: values.name,
    phone: values.phone,
    address: values.mode === "domicilio" ? values.address : "",
    coords: values.coords ? `${values.coords.lat},${values.coords.lng}` : "",
    status: "pendiente",
  };
  await kv.hset(dayKey(values.date), id, JSON.stringify(turno));
  return { ok: true, id };
}

/** Turnos de un día, ordenados por hora (para el panel). */
export async function listTurnos(kv: KV, date: string): Promise<Turno[]> {
  if (!isValidDateString(date)) return [];
  return (await kv.hvals(dayKey(date)))
    .map(parse)
    .filter((t): t is Turno => t !== null)
    .sort((a, b) => a.time.localeCompare(b.time) || a.createdAt.localeCompare(b.createdAt));
}

export type StatusResult = { ok: true } | { ok: false; error: "invalid" | "not-found" | "taken" };

/** Cambia el estado. Cancelar libera el horario; reactivar lo vuelve a tomar solo si sigue libre. */
export async function setTurnoStatus(kv: KV, date: string, id: string, status: unknown): Promise<StatusResult> {
  if (!isValidDateString(date) || !id || !STATUSES.includes(status as Status)) return { ok: false, error: "invalid" };
  const turno = parse(await kv.hget(dayKey(date), id));
  if (!turno) return { ok: false, error: "not-found" };
  const next = status as Status;
  const key = slotKey(turno.date, turno.time);

  if (next === "cancelado" && turno.status !== "cancelado") {
    if ((await kv.get(key)) === id) await kv.del(key);
  } else if (next !== "cancelado" && turno.status === "cancelado") {
    if (!(await kv.setNX(key, id)) && (await kv.get(key)) !== id) return { ok: false, error: "taken" };
  }
  await kv.hset(dayKey(date), id, JSON.stringify({ ...turno, status: next }));
  return { ok: true };
}

export type PinCheck = "ok" | "pin" | "locked" | "no-pin";

/** Compara el PIN con PANEL_PIN. Tras MAX_PIN_FAILS intentos fallidos se bloquea 15 minutos. */
export async function checkPin(kv: KV, pin: unknown, expected: string | undefined): Promise<PinCheck> {
  const want = (expected ?? "").trim();
  if (want.length < 6) return "no-pin";
  const fails = Number((await kv.get("bg:pin-fails")) ?? 0);
  if (fails >= MAX_PIN_FAILS) return "locked";
  if (typeof pin !== "string" || !safeEqual(pin.trim(), want)) {
    await kv.incr("bg:pin-fails", PIN_LOCK_SECONDS);
    return "pin";
  }
  return "ok";
}

function safeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

/**
 * Busca las credenciales de Upstash. Vercel a veces les pone un prefijo al conectar la base
 * (por ejemplo "turnos_bg_KV_REST_API_URL"), así que se aceptan nombres que terminen igual.
 */
export function findRedisEnv(env: Record<string, string | undefined>): { url: string; token: string } {
  const pairs: [string, string][] = [
    ["KV_REST_API_URL", "KV_REST_API_TOKEN"],
    ["UPSTASH_REDIS_REST_URL", "UPSTASH_REDIS_REST_TOKEN"],
  ];
  for (const [urlName, tokenName] of pairs) {
    if (env[urlName] && env[tokenName]) return { url: env[urlName]!.trim(), token: env[tokenName]!.trim() };
  }
  const keys = Object.keys(env).sort();
  for (const [urlName, tokenName] of pairs) {
    for (const k of keys) {
      if (!k.endsWith(`_${urlName}`) || !env[k]) continue;
      const prefix = k.slice(0, -urlName.length);
      const token = env[prefix + tokenName];
      if (token) return { url: env[k]!.trim(), token: token.trim() };
    }
  }
  return { url: "", token: "" };
}

/** Base de datos real (Vercel → Storage → Upstash for Redis). null si todavía no se conectó. */
export async function getKV(): Promise<KV | null> {
  const { url, token } = findRedisEnv(process.env);
  if (!url || !token) return null;
  const { Redis } = await import("@upstash/redis");
  const r = new Redis({ url, token, automaticDeserialization: false });
  return {
    get: async (k) => ((await r.get<string>(k)) ?? null),
    setNX: async (k, v) => (await r.set(k, v, { nx: true })) === "OK",
    del: async (k) => {
      await r.del(k);
    },
    hget: async (k, f) => ((await r.hget<string>(k, f)) ?? null),
    hset: async (k, f, v) => {
      await r.hset(k, { [f]: v });
    },
    hvals: async (k) => ((await r.hvals(k)) as string[]) ?? [],
    incr: async (k, ttl) => {
      const n = await r.incr(k);
      if (n === 1) await r.expire(k, ttl);
      return n;
    },
  };
}
