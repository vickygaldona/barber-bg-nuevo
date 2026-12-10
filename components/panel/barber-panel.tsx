"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  Check,
  ChevronLeft,
  ChevronRight,
  Loader2,
  LogOut,
  MapPin,
  MessageCircle,
  RefreshCw,
  RotateCcw,
  X,
} from "lucide-react";
import { buttonClasses } from "@/components/ui/button";
import { formatARS, formatDateLong, getBusinessNow, mapsLinkFor } from "@/lib/booking";
import {
  PANEL_ERROR_TEXT,
  clientWhatsAppUrl,
  listBookings,
  setBookingStatus,
  type BookingStatus,
  type PanelBooking,
  type PanelError,
} from "@/lib/panel";
import { cn } from "@/lib/utils";

const PIN_KEY = "bg-panel-pin";
const REFRESH_MS = 60_000;

function shiftDate(date: string, days: number): string {
  const d = new Date(`${date}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

/** "Hoy · jueves 15 de octubre" / "Viernes 16 de octubre" (sin el año). */
function dayLabel(date: string, today: string): string {
  if (!date) return "";
  const label = formatDateLong(date).replace(/ de \d{4}$/, "").replace(",", "");
  if (date === today) return `Hoy · ${label}`;
  return label.charAt(0).toUpperCase() + label.slice(1);
}

const STATUS_STYLE: Record<BookingStatus, { label: string; badge: string; card: string }> = {
  pendiente: {
    label: "Pendiente",
    badge: "bg-amber-400/15 text-amber-300 ring-amber-400/40",
    card: "border-amber-400/40",
  },
  confirmado: {
    label: "Confirmado",
    badge: "bg-emerald-400/15 text-emerald-300 ring-emerald-400/40",
    card: "border-emerald-400/40",
  },
  cancelado: {
    label: "Cancelado",
    badge: "bg-white/5 text-ash ring-line",
    card: "border-line opacity-60",
  },
};

/* ------------------------------ Ingreso con PIN ------------------------------ */

function PinScreen({ onEnter, error, loading }: { onEnter: (pin: string) => void; error: string; loading: boolean }) {
  const [pin, setPin] = useState("");
  return (
    <main className="spray-bg flex min-h-svh items-center justify-center px-5">
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (pin.trim()) onEnter(pin.trim());
        }}
        className="w-full max-w-sm rounded-3xl border border-line bg-coal p-6"
      >
        <p className="flex items-baseline gap-2">
          <span className="font-tag neon text-4xl text-bone">BG</span>
          <span className="font-display text-xl tracking-[0.2em] text-brand-soft">Panel</span>
        </p>
        <p className="mt-2 text-sm text-ash">Turnos de BG Barbería. Ingresá el PIN para continuar.</p>
        <label htmlFor="pin" className="mt-6 block text-sm text-ash">
          PIN
        </label>
        <input
          id="pin"
          type="password"
          inputMode="numeric"
          autoComplete="off"
          autoFocus
          value={pin}
          onChange={(e) => setPin(e.target.value)}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? "pin-error" : undefined}
          className="mt-2 h-14 w-full rounded-xl border border-line bg-graphite px-4 text-center text-2xl tracking-[0.4em] text-bone focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/30"
        />
        {error && (
          <p id="pin-error" role="alert" className="mt-3 text-sm text-danger">
            {error}
          </p>
        )}
        <button type="submit" disabled={loading || !pin.trim()} className={buttonClasses({ size: "lg", className: "mt-6 w-full" })}>
          {loading && <Loader2 className="size-4 animate-spin" aria-hidden />} Entrar
        </button>
      </form>
    </main>
  );
}

/* ------------------------------ Tarjeta de turno ------------------------------ */

function BookingCard({
  booking,
  busy,
  onStatus,
}: {
  booking: PanelBooking;
  busy: boolean;
  onStatus: (b: PanelBooking, s: BookingStatus) => void;
}) {
  const st = STATUS_STYLE[booking.status];
  const cancelled = booking.status === "cancelado";
  const coords = booking.coords.split(",").map(Number);
  const mapUrl =
    coords.length === 2 && coords.every(Number.isFinite)
      ? mapsLinkFor({ lat: coords[0], lng: coords[1] })
      : booking.address
        ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(booking.address)}`
        : "";

  return (
    <li className={cn("rounded-3xl border-2 bg-coal p-4", st.card)}>
      <div className="flex items-start justify-between gap-3">
        <p className={cn("font-display text-4xl tabular-nums leading-none text-bone", cancelled && "line-through")}>{booking.time}</p>
        <span className={cn("rounded-full px-3 py-1 text-xs font-semibold ring-1", st.badge)}>{st.label}</span>
      </div>
      <p className={cn("mt-3 text-lg font-semibold text-bone", cancelled && "line-through")}>{booking.name}</p>
      <p className="mt-1 text-sm text-ash">
        {booking.service} · {booking.mode}
        {booking.price != null && <> · {formatARS(booking.price)}</>}
      </p>
      <p className="mt-1 text-sm text-ash">{booking.phone}</p>
      {booking.address && (
        <p className="mt-1 flex items-start gap-1.5 text-sm text-ash">
          <MapPin className="mt-0.5 size-4 shrink-0 text-violet-soft" aria-hidden />
          {mapUrl ? (
            <a href={mapUrl} target="_blank" rel="noopener noreferrer" className="underline underline-offset-4">
              {booking.address}
            </a>
          ) : (
            booking.address
          )}
        </p>
      )}

      <div className="mt-4 grid grid-cols-2 gap-2">
        {booking.status === "pendiente" && (
          <button
            type="button"
            disabled={busy}
            onClick={() => onStatus(booking, "confirmado")}
            className={buttonClasses({ className: "bg-emerald-500 text-ink shadow-none hover:bg-emerald-400" })}
          >
            <Check className="size-4" aria-hidden /> Confirmar
          </button>
        )}
        {cancelled ? (
          <button
            type="button"
            disabled={busy}
            onClick={() => onStatus(booking, "pendiente")}
            className={buttonClasses({ variant: "outline" })}
          >
            <RotateCcw className="size-4" aria-hidden /> Reactivar
          </button>
        ) : (
          <button
            type="button"
            disabled={busy}
            onClick={() => {
              if (window.confirm(`¿Cancelar el turno de ${booking.name} a las ${booking.time}? El horario queda libre.`)) {
                onStatus(booking, "cancelado");
              }
            }}
            className={buttonClasses({ variant: "outline", className: "border-danger/50 text-danger hover:bg-danger/10 hover:border-danger" })}
          >
            <X className="size-4" aria-hidden /> Cancelar
          </button>
        )}
        <a
          href={clientWhatsAppUrl(booking)}
          target="_blank"
          rel="noopener noreferrer"
          className={buttonClasses({
            variant: booking.status === "confirmado" ? "primary" : "outline",
            // En confirmado va primero y a lo ancho: es lo próximo que hay que hacer
            className: cancelled ? "" : booking.status === "confirmado" ? "order-first col-span-2" : "col-span-2",
          })}
        >
          <MessageCircle className="size-4" aria-hidden />
          {booking.status === "confirmado" ? "Avisarle por WhatsApp" : "WhatsApp"}
          <span className="sr-only"> (se abre en una pestaña nueva)</span>
        </a>
      </div>
    </li>
  );
}

/* ------------------------------ Panel ------------------------------ */

export function BarberPanel() {
  const [pin, setPin] = useState<string | null>(null);
  const [checked, setChecked] = useState(false); // ya se miró si había PIN guardado
  const [date, setDate] = useState("");
  const [today, setToday] = useState("");
  const [bookings, setBookings] = useState<PanelBooking[] | null>(null);
  const [loading, setLoading] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [pinError, setPinError] = useState("");
  const [message, setMessage] = useState("");
  const requestId = useRef(0);

  const logout = useCallback((reason = "") => {
    sessionStorage.removeItem(PIN_KEY);
    setPin(null);
    setBookings(null);
    setPinError(reason);
  }, []);

  const handleError = useCallback(
    (error: PanelError) => {
      if (error === "pin" || error === "locked" || error === "no-pin") return logout(PANEL_ERROR_TEXT[error]);
      setMessage(PANEL_ERROR_TEXT[error]);
      setPinError(PANEL_ERROR_TEXT[error]); // por si todavía está en la pantalla del PIN
    },
    [logout],
  );

  const load = useCallback(
    async (p: string, d: string) => {
      const id = ++requestId.current;
      setLoading(true);
      const res = await listBookings(p, d);
      if (id !== requestId.current) return; // llegó una respuesta vieja (se cambió de día)
      setLoading(false);
      if (res.ok) {
        setBookings(res.data);
        setMessage("");
        return true;
      }
      handleError(res.error);
      return false;
    },
    [handleError],
  );

  // Fecha de hoy (en Mendoza) y PIN guardado en esta pestaña
  useEffect(() => {
    const t = getBusinessNow(new Date()).date;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- se lee del navegador una sola vez al abrir
    setToday(t);
    setDate(t);
    setPin(sessionStorage.getItem(PIN_KEY));
    setChecked(true);
  }, []);

  useEffect(() => {
    if (!pin || !date) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- carga de datos al cambiar de día
    void load(pin, date);
    const timer = setInterval(() => {
      if (document.visibilityState === "visible") void load(pin, date);
    }, REFRESH_MS);
    return () => clearInterval(timer);
  }, [pin, date, load]);

  const enter = async (p: string) => {
    setPinError("");
    const ok = await load(p, date || getBusinessNow(new Date()).date);
    if (ok) {
      sessionStorage.setItem(PIN_KEY, p);
      setPin(p);
    }
  };

  const changeStatus = async (b: PanelBooking, status: BookingStatus) => {
    if (!pin) return;
    setBusyId(b.id);
    const res = await setBookingStatus(pin, b.date, b.id, status);
    setBusyId(null);
    if (!res.ok) return handleError(res.error);
    setBookings((list) => list?.map((x) => (x.id === b.id ? { ...x, status } : x)) ?? list);
    if (status === "confirmado") setMessage(`Turno de ${b.name} confirmado. Tocá "Avisarle por WhatsApp" para mandarle la confirmación.`);
    else if (status === "cancelado") setMessage(`Turno de ${b.name} cancelado. El horario de las ${b.time} quedó libre.`);
    else setMessage(`Turno de ${b.name} reactivado como pendiente.`);
  };

  if (!checked) return <main className="min-h-svh" />;
  if (!pin) return <PinScreen onEnter={enter} error={pinError} loading={loading} />;

  const active = bookings?.filter((b) => b.status !== "cancelado") ?? [];
  const pending = active.filter((b) => b.status === "pendiente").length;

  return (
    <main className="min-h-svh pb-[max(2rem,env(safe-area-inset-bottom))]">
      <header className="sticky top-0 z-10 border-b border-line bg-ink/95 px-4 pb-3 pt-[max(0.75rem,env(safe-area-inset-top))]">
        <div className="mx-auto flex max-w-xl items-center justify-between">
          <p className="flex items-baseline gap-2">
            <span className="font-tag neon text-3xl text-bone">BG</span>
            <span className="font-display text-lg tracking-[0.2em] text-brand-soft">Panel</span>
          </p>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => void load(pin, date)}
              aria-label="Actualizar"
              className="inline-flex size-11 items-center justify-center rounded-full text-bone hover:bg-white/5"
            >
              <RefreshCw className={cn("size-5", loading && "animate-spin")} aria-hidden />
            </button>
            <button
              type="button"
              onClick={() => logout()}
              aria-label="Salir"
              className="inline-flex size-11 items-center justify-center rounded-full text-bone hover:bg-white/5"
            >
              <LogOut className="size-5" aria-hidden />
            </button>
          </div>
        </div>

        {/* Selector de día */}
        <div className="mx-auto mt-2 flex max-w-xl items-center gap-2">
          <button
            type="button"
            onClick={() => setDate((d) => shiftDate(d, -1))}
            aria-label="Día anterior"
            className="inline-flex size-11 shrink-0 items-center justify-center rounded-full border border-line text-bone"
          >
            <ChevronLeft className="size-5" aria-hidden />
          </button>
          <label className="relative flex-1">
            <span className="sr-only">Elegir día</span>
            <input
              type="date"
              value={date}
              onChange={(e) => e.target.value && setDate(e.target.value)}
              className="absolute inset-0 opacity-0"
            />
            <span className="pointer-events-none block truncate rounded-full border border-line bg-graphite px-4 py-2.5 text-center text-sm font-semibold text-bone">
              {dayLabel(date, today)}
            </span>
          </label>
          <button
            type="button"
            onClick={() => setDate((d) => shiftDate(d, 1))}
            aria-label="Día siguiente"
            className="inline-flex size-11 shrink-0 items-center justify-center rounded-full border border-line text-bone"
          >
            <ChevronRight className="size-5" aria-hidden />
          </button>
        </div>
        {date !== today && (
          <div className="mx-auto mt-2 max-w-xl text-center">
            <button type="button" onClick={() => setDate(today)} className="text-sm text-brand-soft underline underline-offset-4">
              Volver a hoy
            </button>
          </div>
        )}
      </header>

      <div className="mx-auto max-w-xl px-4 pt-4">
        {message && (
          <p role="status" className="mb-4 rounded-2xl border border-brand/40 bg-brand/10 p-3 text-sm text-bone">
            {message}
          </p>
        )}

        {bookings === null ? (
          <p className="flex items-center justify-center gap-2 py-16 text-ash">
            <Loader2 className="size-5 animate-spin" aria-hidden /> Cargando turnos…
          </p>
        ) : bookings.length === 0 ? (
          <p className="py-16 text-center text-ash">No hay turnos para este día.</p>
        ) : (
          <>
            <p className="mb-3 text-sm text-ash">
              {active.length} {active.length === 1 ? "turno" : "turnos"}
              {pending > 0 && (
                <>
                  {" · "}
                  <span className="font-semibold text-amber-300">
                    {pending} sin confirmar
                  </span>
                </>
              )}
            </p>
            <ul className="space-y-3">
              {bookings.map((b) => (
                <BookingCard key={b.id} booking={b} busy={busyId === b.id} onStatus={changeStatus} />
              ))}
            </ul>
          </>
        )}
      </div>
    </main>
  );
}
