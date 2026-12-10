import {
  BUSINESS,
  MIN_NOTICE_HOURS,
  MODES,
  SCHEDULE,
  SERVICES,
  SLOT_MINUTES,
  TIME_ZONE,
  type ModeId,
  type Service,
  type ServiceId,
} from "./config";

export interface Coords {
  lat: number;
  lng: number;
}

export interface BookingValues {
  mode: ModeId | "";
  service: ServiceId | "";
  date: string; // YYYY-MM-DD
  time: string; // HH:MM
  name: string;
  phone: string;
  address: string;
  coords: Coords | null;
}

export type BookingField =
  | "mode"
  | "service"
  | "date"
  | "time"
  | "name"
  | "phone"
  | "address";

export type BookingErrors = Partial<Record<BookingField, string>>;

export type SlotReason = "past" | "notice";

export interface Slot {
  time: string;
  disabled: boolean;
  reason?: SlotReason;
}

export const EMPTY_VALUES: BookingValues = {
  mode: "",
  service: "",
  date: "",
  time: "",
  name: "",
  phone: "",
  address: "",
  coords: null,
};

const pad = (n: number) => String(n).padStart(2, "0");

/** Fecha y minutos del día "ahora" en la zona horaria del negocio, sin importar la zona del navegador. */
export function getBusinessNow(now: Date): { date: string; minutes: number } {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: TIME_ZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(now);
  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? "0";
  return {
    date: `${get("year")}-${get("month")}-${get("day")}`,
    minutes: Number(get("hour")) * 60 + Number(get("minute")),
  };
}

export function isValidDateString(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const d = new Date(`${value}T12:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === value;
}

/** Día de la semana (0 = domingo) de una fecha YYYY-MM-DD, independiente de zonas horarias. */
export function weekdayOf(value: string): number {
  return new Date(`${value}T12:00:00Z`).getUTCDay();
}

/** Todos los horarios de inicio posibles del día, según el calendario de atención. */
export function getScheduledTimes(date: string): string[] {
  if (!isValidDateString(date)) return [];
  const ranges = SCHEDULE[weekdayOf(date)] ?? [];
  const times: string[] = [];
  for (const [from, to] of ranges) {
    for (let minute = from * 60; minute + SLOT_MINUTES <= to * 60; minute += SLOT_MINUTES) {
      times.push(`${pad(Math.floor(minute / 60))}:${pad(minute % 60)}`);
    }
  }
  return times;
}

const toMinutes = (time: string) => {
  const [h, m] = time.split(":").map(Number);
  return h * 60 + m;
};

/** Horarios del día con su estado según fecha pasada y anticipación mínima. */
export function getDaySlots(date: string, now: Date): { closed: boolean; slots: Slot[] } {
  const times = getScheduledTimes(date);
  if (times.length === 0) return { closed: true, slots: [] };

  const today = getBusinessNow(now);
  const slots: Slot[] = times.map((time) => {
    if (date < today.date) return { time, disabled: true, reason: "past" as const };
    if (date === today.date) {
      const start = toMinutes(time);
      if (start < today.minutes) return { time, disabled: true, reason: "past" as const };
      if (start < today.minutes + MIN_NOTICE_HOURS * 60) {
        return { time, disabled: true, reason: "notice" as const };
      }
    }
    return { time, disabled: false };
  });
  return { closed: false, slots };
}

export function getService(id: string): Service | undefined {
  return SERVICES.find((s) => s.id === id);
}

export function getModeLabel(id: string): string {
  return MODES.find((m) => m.id === id)?.label ?? "";
}

export function getPrice(service: ServiceId | "", mode: ModeId | ""): number | null {
  if (!service || !mode) return null;
  return getService(service)?.prices[mode] ?? null;
}

const arsFormatter = new Intl.NumberFormat("es-AR", {
  style: "currency",
  currency: "ARS",
  maximumFractionDigits: 0,
  minimumFractionDigits: 0,
});

/** Formato ARS: "$ 6.500" */
export function formatARS(value: number): string {
  return arsFormatter.format(value).replace(/\u00a0/g, " ");
}

/** Suma días a una fecha YYYY-MM-DD (sin depender de la zona horaria del teléfono). */
export function addDays(date: string, days: number): string {
  const d = new Date(`${date}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

const WEEKDAYS_SHORT = ["Dom", "Lun", "Mar", "Mié", "Jue", "Vie", "Sáb"];
const MONTHS_SHORT = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];

export type DayOption = { date: string; top: string; day: number; month: string; label: string; closed: boolean };

/** Próximos días para elegir en el formulario, empezando por hoy (día de Mendoza). */
export function upcomingDays(today: string, count: number): DayOption[] {
  return Array.from({ length: count }, (_, i) => {
    const date = addDays(today, i);
    const wd = weekdayOf(date);
    const month = Number(date.slice(5, 7)) - 1;
    return {
      date,
      top: i === 0 ? "Hoy" : i === 1 ? "Mañana" : WEEKDAYS_SHORT[wd],
      day: Number(date.slice(8, 10)),
      month: MONTHS_SHORT[month],
      label: formatDateLong(date).replace(/ de \d{4}$/, "").replace(",", ""),
      closed: (SCHEDULE[wd] ?? []).length === 0,
    };
  });
}

export function formatDateLong(date: string): string {
  if (!isValidDateString(date)) return date;
  return new Intl.DateTimeFormat("es-AR", {
    timeZone: "UTC",
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(new Date(`${date}T12:00:00Z`));
}

export function normalizePhone(value: string): string {
  return value.replace(/[^\d+]/g, "");
}

export function validateBooking(values: BookingValues, now: Date): BookingErrors {
  const errors: BookingErrors = {};

  if (!values.mode) errors.mode = "Elegí si querés la atención en el local o a domicilio.";
  if (!values.service) errors.service = "Elegí un servicio.";

  if (!values.date) {
    errors.date = "Elegí una fecha.";
  } else if (!isValidDateString(values.date)) {
    errors.date = "La fecha no es válida.";
  } else {
    const today = getBusinessNow(now).date;
    if (values.date < today) {
      errors.date = "Esa fecha ya pasó. Elegí hoy o una fecha futura.";
    } else if (getScheduledTimes(values.date).length === 0) {
      errors.date = "Los domingos estamos cerrados. Elegí otro día.";
    }
  }

  if (!errors.date && values.date) {
    if (!values.time) {
      errors.time = "Elegí un horario.";
    } else {
      const slot = getDaySlots(values.date, now).slots.find((s) => s.time === values.time);
      if (!slot) {
        errors.time = "Ese horario no está dentro de nuestro horario de atención.";
      } else if (slot.reason === "past") {
        errors.time = "Ese horario ya pasó. Elegí otro.";
      } else if (slot.reason === "notice") {
        errors.time = `Para el mismo día necesitamos al menos ${MIN_NOTICE_HOURS} horas de anticipación.`;
      }
    }
  } else if (!values.date) {
    errors.time = "Elegí primero una fecha y después un horario.";
  }

  if (values.name.trim().length < 2) errors.name = "Ingresá tu nombre.";

  const digits = values.phone.replace(/\D/g, "");
  if (digits.length < 8 || digits.length > 15) {
    errors.phone = "Ingresá un teléfono válido (entre 8 y 15 dígitos).";
  }

  if (values.mode === "domicilio" && values.address.trim().length < 5) {
    errors.address = "Para la atención a domicilio necesitamos tu dirección exacta.";
  }

  return errors;
}

export function mapsLinkFor(coords: Coords): string {
  return `https://www.google.com/maps?q=${coords.lat.toFixed(6)},${coords.lng.toFixed(6)}`;
}

/** Mensaje de WhatsApp con todos los datos de la solicitud. Presupone valores ya validados. */
export function buildWhatsAppMessage(values: BookingValues): string {
  const service = getService(values.service);
  const price = getPrice(values.service, values.mode);
  const lines = [
    `Hola ${BUSINESS.name}, quiero solicitar un turno:`,
    "",
    `• Servicio: ${service?.name ?? values.service}`,
    `• Modalidad: ${getModeLabel(values.mode)}`,
    `• Precio: ${price !== null ? formatARS(price) : "-"}`,
    `• Fecha: ${formatDateLong(values.date)}`,
    `• Horario: ${values.time} hs (turno de 1 hora)`,
    `• Nombre: ${values.name.trim()}`,
    `• Teléfono: ${values.phone.trim()}`,
  ];
  if (values.mode === "domicilio") {
    lines.push(`• Dirección: ${values.address.trim()}`);
    if (values.coords) lines.push(`• Ubicación: ${mapsLinkFor(values.coords)}`);
  }
  lines.push("", "Quedo atento/a a que me confirmen el turno. ¡Gracias!");
  return lines.join("\n");
}

export function buildWhatsAppUrl(message: string): string {
  return `${BUSINESS.whatsappUrl}?text=${encodeURIComponent(message)}`;
}

/** Evento del navegador que usan las tarjetas de servicios para preseleccionar el servicio en el formulario. */
export const SELECT_SERVICE_EVENT = "bg:select-service";
