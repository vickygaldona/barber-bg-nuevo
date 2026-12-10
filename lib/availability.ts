import type { BookingValues } from "./booking";

/**
 * Turnos guardados en el mismo Vercel de la web (Vercel → Storage → Upstash for Redis, ver CONFIGURAR.md).
 * La web consulta /api/turnos para tachar horarios ocupados y guarda ahí cada solicitud.
 * Con NEXT_PUBLIC_TURNOS=off la web no consulta ni guarda: solo arma la solicitud por WhatsApp.
 */
export const availabilityEnabled = (process.env.NEXT_PUBLIC_TURNOS ?? "").trim().toLowerCase() !== "off";

const API = "/api/turnos";
const REQUEST_TIMEOUT_MS = 8000;

async function request(input: string, init: RequestInit, outerSignal?: AbortSignal): Promise<{ status: number; data: unknown }> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
  const onAbort = () => controller.abort();
  outerSignal?.addEventListener("abort", onAbort);
  try {
    const res = await fetch(input, { ...init, signal: controller.signal, cache: "no-store" });
    let data: unknown = null;
    try {
      data = await res.json();
    } catch {
      data = null;
    }
    return { status: res.status, data };
  } finally {
    clearTimeout(timeout);
    outerSignal?.removeEventListener("abort", onAbort);
  }
}

/** Horarios ya ocupados para una fecha (formato HH:MM). Lanza error si el servidor no responde bien. */
export async function fetchBookedTimes(date: string, signal?: AbortSignal): Promise<string[]> {
  if (!availabilityEnabled) throw new Error("Turnos desactivados");
  const { data } = await request(`${API}?date=${encodeURIComponent(date)}`, { method: "GET" }, signal);
  const d = data as { ok?: boolean; booked?: unknown } | null;
  if (!d || d.ok !== true || !Array.isArray(d.booked)) throw new Error("Respuesta inesperada");
  return d.booked.filter((t): t is string => typeof t === "string");
}

export type SaveResult = { status: "saved" } | { status: "taken" } | { status: "error" };

/** Guarda la solicitud como "pendiente" (el horario queda tachado). Nunca confirma el turno por sí sola. */
export async function saveBookingRequest(values: BookingValues): Promise<SaveResult> {
  if (!availabilityEnabled) return { status: "error" };
  try {
    const { data } = await request(API, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        mode: values.mode,
        service: values.service,
        date: values.date,
        time: values.time,
        name: values.name.trim(),
        phone: values.phone.trim(),
        address: values.mode === "domicilio" ? values.address.trim() : "",
        coords: values.coords,
      }),
    });
    const d = data as { ok?: boolean; error?: string } | null;
    if (d?.ok === true) return { status: "saved" };
    if (d?.error === "taken") return { status: "taken" };
    return { status: "error" };
  } catch {
    return { status: "error" };
  }
}
