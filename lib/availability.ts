import { getModeLabel, getPrice, getService, type BookingValues } from "./booking";
import { APPS_SCRIPT_URL_DEFAULT } from "./config";

/**
 * Integración con Google Sheets vía Google Apps Script (ver CONFIGURAR.md).
 * Usa NEXT_PUBLIC_APPS_SCRIPT_URL si está definida; si no, la URL de lib/config.ts.
 * Si la URL queda vacía, la web NO consulta ni guarda turnos: solo arma la solicitud por WhatsApp.
 */
const RAW_URL = (process.env.NEXT_PUBLIC_APPS_SCRIPT_URL ?? APPS_SCRIPT_URL_DEFAULT).trim();

export const APPS_SCRIPT_URL = RAW_URL.startsWith("https://script.google.com/") ? RAW_URL : "";
export const availabilityEnabled = APPS_SCRIPT_URL !== "";

const REQUEST_TIMEOUT_MS = 8000;

async function request(input: string, init: RequestInit, outerSignal?: AbortSignal): Promise<unknown> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
  const onAbort = () => controller.abort();
  outerSignal?.addEventListener("abort", onAbort);
  try {
    const res = await fetch(input, { ...init, signal: controller.signal });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return await res.json();
  } finally {
    clearTimeout(timeout);
    outerSignal?.removeEventListener("abort", onAbort);
  }
}

/** Horarios ya ocupados para una fecha (formato HH:MM). Lanza error si el script no responde bien. */
export async function fetchBookedTimes(date: string, signal?: AbortSignal): Promise<string[]> {
  if (!availabilityEnabled) throw new Error("Integración no configurada");
  const url = `${APPS_SCRIPT_URL}?action=booked&date=${encodeURIComponent(date)}`;
  const data = (await request(url, { method: "GET" }, signal)) as {
    ok?: boolean;
    booked?: unknown;
  };
  if (!data || data.ok !== true || !Array.isArray(data.booked)) {
    throw new Error("Respuesta inesperada del script");
  }
  return data.booked.filter((t): t is string => typeof t === "string");
}

export type SaveResult = { status: "saved" } | { status: "taken" } | { status: "error" };

/** Guarda la solicitud como "pendiente" en la planilla. Nunca confirma el turno por sí sola. */
export async function saveBookingRequest(values: BookingValues): Promise<SaveResult> {
  if (!availabilityEnabled) return { status: "error" };
  const service = getService(values.service);
  const payload = {
    action: "book",
    date: values.date,
    time: values.time,
    service: service?.name ?? values.service,
    mode: getModeLabel(values.mode),
    price: getPrice(values.service, values.mode),
    name: values.name.trim(),
    phone: values.phone.trim(),
    address: values.mode === "domicilio" ? values.address.trim() : "",
    coords: values.coords ? `${values.coords.lat},${values.coords.lng}` : "",
  };
  try {
    // text/plain evita el preflight CORS, que Apps Script no soporta.
    const data = (await request(APPS_SCRIPT_URL, {
      method: "POST",
      headers: { "Content-Type": "text/plain;charset=utf-8" },
      body: JSON.stringify(payload),
    })) as { ok?: boolean; error?: string };
    if (data?.ok === true) return { status: "saved" };
    if (data?.error === "taken") return { status: "taken" };
    return { status: "error" };
  } catch {
    return { status: "error" };
  }
}
