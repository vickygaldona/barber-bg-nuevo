import { APPS_SCRIPT_URL, availabilityEnabled } from "./availability";
import { BUSINESS } from "./config";
import { formatDateLong } from "./booking";

/**
 * Panel del barbero (/panel). Habla con el mismo Google Apps Script que guarda las reservas,
 * mandando el PIN en cada pedido. El PIN se valida en el script (Propiedad PANEL_PIN), nunca acá.
 */

export type BookingStatus = "pendiente" | "confirmado" | "cancelado";

export type PanelBooking = {
  id: string;
  date: string;
  time: string;
  service: string;
  mode: string;
  price: number | null;
  name: string;
  phone: string;
  address: string;
  coords: string;
  status: BookingStatus;
};

export type PanelError = "pin" | "locked" | "no-pin" | "taken" | "not-found" | "invalid" | "network" | "not-configured";

export type PanelResult<T> = { ok: true; data: T } | { ok: false; error: PanelError };

const TIMEOUT_MS = 10000;

async function call<T>(payload: Record<string, unknown>, pick: (d: Record<string, unknown>) => T): Promise<PanelResult<T>> {
  if (!availabilityEnabled) return { ok: false, error: "not-configured" };
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    // text/plain evita el preflight CORS, que Apps Script no soporta.
    const res = await fetch(APPS_SCRIPT_URL, {
      method: "POST",
      headers: { "Content-Type": "text/plain;charset=utf-8" },
      body: JSON.stringify(payload),
      signal: controller.signal,
    });
    const data = (await res.json()) as Record<string, unknown>;
    if (data?.ok === true) return { ok: true, data: pick(data) };
    const known: PanelError[] = ["pin", "locked", "no-pin", "taken", "not-found", "invalid"];
    const error = known.find((e) => e === data?.error) ?? "network";
    return { ok: false, error };
  } catch {
    return { ok: false, error: "network" };
  } finally {
    clearTimeout(timer);
  }
}

const STATUSES: BookingStatus[] = ["pendiente", "confirmado", "cancelado"];

function toBooking(raw: unknown): PanelBooking | null {
  if (!raw || typeof raw !== "object") return null;
  const r = raw as Record<string, unknown>;
  const str = (v: unknown) => (typeof v === "string" ? v : v == null ? "" : String(v));
  const status = str(r.status).toLowerCase() as BookingStatus;
  if (!str(r.id) || !str(r.time)) return null;
  return {
    id: str(r.id),
    date: str(r.date),
    time: str(r.time),
    service: str(r.service),
    mode: str(r.mode),
    price: typeof r.price === "number" ? r.price : null,
    name: str(r.name),
    phone: str(r.phone),
    address: str(r.address),
    coords: str(r.coords),
    status: STATUSES.includes(status) ? status : "pendiente",
  };
}

export function listBookings(pin: string, date: string) {
  return call({ action: "list", pin, date }, (d) =>
    (Array.isArray(d.bookings) ? d.bookings : []).map(toBooking).filter((b): b is PanelBooking => b !== null),
  );
}

export function setBookingStatus(pin: string, id: string, status: BookingStatus) {
  return call({ action: "status", pin, id, status }, () => true);
}

/**
 * Teléfono argentino -> número para wa.me (549 + característica + número).
 * Acepta formatos como "260 420-3037", "0260 15 420-3037", "+54 9 260 4203037".
 */
export function toWhatsAppNumber(phone: string): string {
  let d = phone.replace(/\D/g, "");
  if (d.startsWith("00")) d = d.slice(2);
  if (d.startsWith("54")) d = d.slice(2);
  if (d.startsWith("9")) d = d.slice(1);
  if (d.startsWith("0")) d = d.slice(1);
  // Quita el "15" de celulares viejos: característica (2 a 4 dígitos) + 15 + número, 12 dígitos en total
  if (d.length === 12) {
    for (const area of [2, 3, 4]) {
      if (d.slice(area, area + 2) === "15") {
        d = d.slice(0, area) + d.slice(area + 2);
        break;
      }
    }
  }
  return `549${d}`;
}

export function clientWhatsAppUrl(b: PanelBooking): string {
  const when = `${formatDateLong(b.date)} a las ${b.time}`;
  const text =
    b.status === "cancelado"
      ? `Hola ${b.name}! Te escribimos de ${BUSINESS.name} por tu turno del ${when}. Ese horario no lo podemos tomar, ¿te queda bien otro?`
      : `Hola ${b.name}! Te confirmamos tu turno en ${BUSINESS.name} el ${when} (${b.service}, ${b.mode.toLowerCase()}). ¡Te esperamos! ✂️`;
  return `https://wa.me/${toWhatsAppNumber(b.phone)}?text=${encodeURIComponent(text)}`;
}

export const PANEL_ERROR_TEXT: Record<PanelError, string> = {
  pin: "PIN incorrecto.",
  locked: "Demasiados intentos fallidos. Esperá 15 minutos y probá de nuevo.",
  "no-pin": "Falta configurar el PIN en el script de Google (propiedad PANEL_PIN, mínimo 6 dígitos).",
  taken: "Ese horario ya lo tomó otra persona: no se puede volver a activar este turno.",
  "not-found": "No se encontró el turno. Actualizá la lista.",
  invalid: "Pedido inválido. Actualizá la lista.",
  network: "No se pudo conectar. Revisá la conexión y probá de nuevo.",
  "not-configured": "La planilla de turnos todavía no está conectada (falta NEXT_PUBLIC_APPS_SCRIPT_URL). Ver CONFIGURAR.md.",
};
