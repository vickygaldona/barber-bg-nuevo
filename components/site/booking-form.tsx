"use client";

import { useEffect, useRef, useState, useSyncExternalStore, type FormEvent } from "react";
import { AlertCircle, CalendarDays, Check, Clock, Home, Loader2, LocateFixed, MessageCircle, Store } from "lucide-react";
import { BUSINESS, MIN_NOTICE_HOURS, MODES, SERVICES, type ModeId, type ServiceId } from "@/lib/config";
import {
  EMPTY_VALUES,
  SELECT_SERVICE_EVENT,
  buildWhatsAppMessage,
  buildWhatsAppUrl,
  formatARS,
  formatDateLong,
  upcomingDays,
  getBusinessNow,
  getDaySlots,
  getModeLabel,
  getPrice,
  getService,
  isValidDateString,
  validateBooking,
  type BookingErrors,
  type BookingField,
  type BookingValues,
} from "@/lib/booking";
import { availabilityEnabled, fetchBookedTimes, saveBookingRequest } from "@/lib/availability";
import { Button, buttonClasses } from "@/components/ui/button";
import { cn } from "@/lib/utils";

/* ---------- reloj del navegador (null en el servidor para evitar desajustes de hidratación) ---------- */
function subscribeMinute(callback: () => void) {
  const id = setInterval(callback, 30_000);
  return () => clearInterval(id);
}
const minuteSnapshot = () => Math.floor(Date.now() / 60_000) * 60_000;
function useNow(): Date | null {
  const ts = useSyncExternalStore(subscribeMinute, minuteSnapshot, () => null);
  return ts === null ? null : new Date(ts);
}

type Step = "form" | "summary" | "sent";
type GeoStatus = "idle" | "loading" | "denied" | "unsupported" | "error";
type Availability = { date: string; booked: string[] | null; failed: boolean };
/** Cuántos días para adelante se pueden elegir. */
const DAYS_AHEAD = 21;

type SentInfo = { url: string; registered: "saved" | "failed" | "not-configured" };

const inputClass =
  "mt-2 h-12 w-full rounded-xl border border-line bg-graphite px-4 text-base text-bone placeholder:text-ash/60 focus:border-brand focus:ring-2 focus:ring-brand/30 focus:outline-none aria-[invalid=true]:border-danger";

function ErrorText({ id, message }: { id: string; message?: string }) {
  if (!message) return null;
  return (
    <p id={id} role="alert" className="mt-2 flex items-start gap-2 text-sm text-danger">
      <AlertCircle className="mt-0.5 size-4 shrink-0" aria-hidden /> {message}
    </p>
  );
}

function StepTitle({ n, children }: { n: number; children: React.ReactNode }) {
  return (
    <legend className="flex items-center gap-3 font-display text-2xl text-bone">
      <span className="font-tag flex size-9 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-brand to-violet text-xl normal-case text-white">
        {n}
      </span>
      {children}
    </legend>
  );
}

export function BookingForm() {
  const now = useNow();
  const [values, setValues] = useState<BookingValues>(EMPTY_VALUES);
  const [errors, setErrors] = useState<BookingErrors>({});
  const [step, setStep] = useState<Step>("form");
  const [avail, setAvail] = useState<Availability | null>(null);
  const [refreshKey, setRefreshKey] = useState(0);
  const [geo, setGeo] = useState<GeoStatus>("idle");
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState<SentInfo | null>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);

  const set = <K extends keyof BookingValues>(key: K, value: BookingValues[K]) => {
    setValues((v) => ({ ...v, [key]: value }));
    if (key in errors) setErrors((e) => ({ ...e, [key]: undefined }));
  };

  /* Preselección desde las tarjetas de servicios */
  useEffect(() => {
    const onSelect = (e: Event) => {
      const id = (e as CustomEvent<string>).detail;
      if (getService(id)) setValues((v) => ({ ...v, service: id as ServiceId }));
    };
    window.addEventListener(SELECT_SERVICE_EVENT, onSelect);
    return () => window.removeEventListener(SELECT_SERVICE_EVENT, onSelect);
  }, []);

  /* Consulta de turnos ocupados (desde /api/turnos) */
  useEffect(() => {
    if (!availabilityEnabled || !isValidDateString(values.date)) return;
    const controller = new AbortController();
    const date = values.date;
    fetchBookedTimes(date, controller.signal)
      .then((booked) => setAvail({ date, booked, failed: false }))
      .catch(() => {
        if (!controller.signal.aborted) setAvail({ date, booked: null, failed: true });
      });
    return () => controller.abort();
  }, [values.date, refreshKey]);

  /* Mover el foco al título al cambiar de paso */
  useEffect(() => {
    if (step !== "form") headingRef.current?.focus();
  }, [step]);

  const today = now ? getBusinessNow(now).date : undefined;
  const day = now && isValidDateString(values.date) ? getDaySlots(values.date, now) : null;
  const availStatus: "disabled" | "loading" | "ok" | "error" = !availabilityEnabled
    ? "disabled"
    : !isValidDateString(values.date)
      ? "loading"
      : avail?.date !== values.date
        ? "loading"
        : avail.failed
          ? "error"
          : "ok";
  const booked = availStatus === "ok" ? (avail?.booked ?? []) : [];

  const price = getPrice(values.service, values.mode);
  const service = getService(values.service);

  const focusFirstError = (errs: BookingErrors) => {
    const order: BookingField[] = ["mode", "service", "date", "time", "name", "phone", "address"];
    const first = order.find((f) => errs[f]);
    if (first) requestAnimationFrame(() => document.getElementById(`campo-${first}`)?.focus());
  };

  const onReview = (e: FormEvent) => {
    e.preventDefault();
    const current = new Date();
    const errs = validateBooking(values, current);
    if (!errs.time && booked.includes(values.time)) {
      errs.time = "Ese horario figura como ocupado. Elegí otro.";
    }
    setErrors(errs);
    if (Object.keys(errs).length > 0) {
      focusFirstError(errs);
      return;
    }
    setStep("summary");
  };

  const askLocation = () => {
    if (!("geolocation" in navigator)) {
      setGeo("unsupported");
      return;
    }
    setGeo("loading");
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setValues((v) => ({ ...v, coords: { lat: pos.coords.latitude, lng: pos.coords.longitude } }));
        setGeo("idle");
      },
      (err) => setGeo(err.code === err.PERMISSION_DENIED ? "denied" : "error"),
      { timeout: 10_000, maximumAge: 60_000 },
    );
  };

  const confirm = async () => {
    if (sending) return;
    const errs = validateBooking(values, new Date());
    if (Object.keys(errs).length > 0) {
      setErrors(errs);
      setStep("form");
      focusFirstError(errs);
      return;
    }
    const url = buildWhatsAppUrl(buildWhatsAppMessage(values));

    if (!availabilityEnabled) {
      window.open(url, "_blank", "noopener");
      setSent({ url, registered: "not-configured" });
      setStep("sent");
      return;
    }

    // iPhone bloquea ventanas abiertas después de esperar al servidor: abrimos la pestaña ya y la dirigimos después.
    const popup = window.open("", "_blank");
    if (popup) popup.opener = null;

    setSending(true);
    const result = await saveBookingRequest(values);
    setSending(false);
    if (result.status === "taken") {
      popup?.close();
      setValues((v) => ({ ...v, time: "" }));
      setErrors({ time: "Ese horario se acaba de ocupar. Elegí otro." });
      setRefreshKey((k) => k + 1);
      setStep("form");
      return;
    }
    if (popup && !popup.closed) popup.location.href = url;
    else window.open(url, "_blank", "noopener");
    setSent({ url, registered: result.status === "saved" ? "saved" : "failed" });
    setStep("sent");
  };

  const reset = () => {
    setValues(EMPTY_VALUES);
    setErrors({});
    setSent(null);
    setGeo("idle");
    setStep("form");
  };

  /* ---------- Paso 3: enviado ---------- */
  if (step === "sent" && sent) {
    return (
      <div className="rounded-3xl border border-brand/40 bg-coal p-5 sm:p-9">
        <h3 ref={headingRef} tabIndex={-1} className="font-display text-3xl text-bone outline-none">
          Tu solicitud está lista para enviar por WhatsApp
        </h3>
        <p className="mt-4 text-ash">
          Abrimos WhatsApp con tu solicitud ya escrita. <strong className="text-bone">Falta que envíes el mensaje.</strong>{" "}
          El turno <strong className="text-bone">no está confirmado</strong> hasta que {BUSINESS.name} te responda
          confirmándolo.
        </p>
        <p className="mt-3 text-sm text-ash" role="status">
          {sent.registered === "saved" &&
            "Además, tu solicitud quedó registrada como pendiente en nuestra agenda."}
          {sent.registered === "failed" &&
            "No pudimos registrar la solicitud en nuestra agenda; igualmente podés enviarla por WhatsApp."}
          {sent.registered === "not-configured" &&
            "Esta web no guarda turnos: la solicitud se gestiona únicamente por WhatsApp."}
        </p>
        <div className="mt-7 flex flex-col gap-3 sm:flex-row">
          <a href={sent.url} target="_blank" rel="noopener noreferrer" className={buttonClasses({ size: "lg" })}>
            <MessageCircle className="size-4" aria-hidden /> Abrir WhatsApp otra vez
            <span className="sr-only"> (se abre en una pestaña nueva)</span>
          </a>
          <Button variant="outline" size="lg" onClick={reset}>
            Hacer otra solicitud
          </Button>
        </div>
      </div>
    );
  }

  /* ---------- Paso 2: resumen ---------- */
  if (step === "summary") {
    const rows: [string, string][] = [
      ["Servicio", service?.name ?? ""],
      ["Modalidad", getModeLabel(values.mode)],
      ["Precio", price !== null ? formatARS(price) : "-"],
      ["Fecha", formatDateLong(values.date)],
      ["Horario", `${values.time} hs (turno de 1 hora)`],
      ["Nombre", values.name.trim()],
      ["Teléfono", values.phone.trim()],
    ];
    if (values.mode === "domicilio") {
      rows.push(["Dirección", values.address.trim()]);
      if (values.coords) rows.push(["Ubicación", "Compartida desde tu dispositivo"]);
    }
    return (
      <div className="rounded-3xl border border-line bg-coal p-5 sm:p-9">
        <h3 ref={headingRef} tabIndex={-1} className="font-display text-3xl text-bone outline-none">
          Revisá tu solicitud
        </h3>
        <dl className="mt-6 divide-y divide-line">
          {rows.map(([k, v]) => (
            <div key={k} className="flex flex-col gap-1 py-3 sm:flex-row sm:justify-between sm:gap-6">
              <dt className="text-sm text-ash">{k}</dt>
              <dd className="text-bone sm:text-right">{v}</dd>
            </div>
          ))}
        </dl>

        <div className="mt-6 rounded-xl border border-brand/30 bg-brand/5 p-4 text-sm text-ash">
          <p>
            Al pulsar <strong className="text-bone">«Confirmar por WhatsApp»</strong> se abre WhatsApp con este
            mensaje escrito para que lo envíes a {BUSINESS.name}. Es una <strong className="text-bone">solicitud</strong>:
            el turno queda confirmado recién cuando el negocio te responda.
          </p>
          {availabilityEnabled && (
            <p className="mt-2">También registraremos la solicitud como pendiente en nuestra agenda.</p>
          )}
        </div>

        <div className="mt-7 flex flex-col gap-3 sm:flex-row">
          <Button size="lg" onClick={confirm} disabled={sending}>
            {sending ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <MessageCircle className="size-4" aria-hidden />}
            {sending ? "Registrando…" : "Confirmar por WhatsApp"}
          </Button>
          <Button variant="outline" size="lg" onClick={() => setStep("form")} disabled={sending}>
            Editar datos
          </Button>
        </div>
      </div>
    );
  }

  /* ---------- Paso 1: formulario ---------- */
  const hasErrors = Object.values(errors).some(Boolean);
  return (
    <form onSubmit={onReview} noValidate className="space-y-10 rounded-3xl border border-line bg-coal p-5 sm:p-9">
      <h3 ref={headingRef} tabIndex={-1} className="sr-only">
        Formulario de reserva
      </h3>
      {hasErrors && (
        <p role="alert" className="flex items-start gap-2 rounded-xl border border-danger/40 bg-danger/10 p-4 text-sm text-danger">
          <AlertCircle className="mt-0.5 size-4 shrink-0" aria-hidden /> Revisá los campos marcados antes de continuar.
        </p>
      )}

      {/* 1. Modalidad */}
      <fieldset id="campo-mode" tabIndex={-1} aria-describedby={errors.mode ? "err-mode" : undefined} className="outline-none">
        <StepTitle n={1}>¿Dónde querés la atención?</StepTitle>
        <div className="mt-5 grid gap-3 sm:grid-cols-2">
          {MODES.map((m) => (
            <label key={m.id} className="cursor-pointer">
              <input
                type="radio"
                name="mode"
                value={m.id}
                checked={values.mode === m.id}
                onChange={() => set("mode", m.id as ModeId)}
                className="peer sr-only"
              />
              <span className="flex items-center gap-4 rounded-xl border border-line bg-graphite p-4 transition-colors peer-checked:border-brand peer-checked:bg-brand/10 peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-brand-soft">
                {m.id === "local" ? <Store className="size-6 text-brand" aria-hidden /> : <Home className="size-6 text-brand" aria-hidden />}
                <span>
                  <span className="block text-bone">{m.label}</span>
                  <span className="block text-sm text-ash">{m.hint}</span>
                </span>
              </span>
            </label>
          ))}
        </div>
        <ErrorText id="err-mode" message={errors.mode} />
      </fieldset>

      {/* 2. Servicio */}
      <fieldset id="campo-service" tabIndex={-1} aria-describedby={errors.service ? "err-service" : undefined} className="outline-none">
        <StepTitle n={2}>Servicio</StepTitle>
        <div className="mt-5 grid gap-3 sm:grid-cols-3">
          {SERVICES.map((s) => (
            <label key={s.id} className="cursor-pointer">
              <input
                type="radio"
                name="service"
                value={s.id}
                checked={values.service === s.id}
                onChange={() => set("service", s.id)}
                className="peer sr-only"
              />
              <span className="block h-full rounded-xl border border-line bg-graphite p-4 transition-colors peer-checked:border-brand peer-checked:bg-brand/10 peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-brand-soft">
                <span className="block text-bone">{s.name}</span>
                <span className="mt-2 block text-sm text-ash">
                  {values.mode ? (
                    <span className="text-brand-soft">{formatARS(s.prices[values.mode])}</span>
                  ) : (
                    <>
                      Local {formatARS(s.prices.local)}
                      <br />
                      Domicilio {formatARS(s.prices.domicilio)}
                    </>
                  )}
                </span>
              </span>
            </label>
          ))}
        </div>
        <ErrorText id="err-service" message={errors.service} />
      </fieldset>

      {/* 3. Fecha y horario */}
      <fieldset className="min-w-0 space-y-6">
        <StepTitle n={3}>Fecha y horario</StepTitle>
        <div>
          <p id="etiqueta-fecha" className="flex items-center gap-2 text-sm text-ash">
            <CalendarDays className="size-4 text-brand" aria-hidden /> Fecha
          </p>
          <div
            role="radiogroup"
            aria-labelledby="etiqueta-fecha"
            aria-describedby={errors.date ? "err-date" : "ayuda-horarios"}
            className="-mx-1 mt-3 flex snap-x gap-2 overflow-x-auto px-1 pb-2 [scrollbar-width:thin]"
          >
            {(today ? upcomingDays(today, DAYS_AHEAD) : []).map((d, i) => {
              const noSlotsLeft = !d.closed && i === 0 && now !== null && getDaySlots(d.date, now).slots.every((s) => s.disabled);
              const disabled = d.closed || noSlotsLeft;
              return (
                <label key={d.date} className={cn("shrink-0 snap-start", disabled ? "cursor-not-allowed" : "cursor-pointer")}>
                  <input
                    id={i === 0 ? "campo-date" : undefined}
                    type="radio"
                    name="date"
                    value={d.date}
                    disabled={disabled}
                    checked={values.date === d.date}
                    onChange={() => {
                      setValues((v) => ({ ...v, date: d.date, time: "" }));
                      setErrors((er) => ({ ...er, date: undefined, time: undefined }));
                    }}
                    aria-label={`${d.label}${d.closed ? " (cerrado)" : noSlotsLeft ? " (sin horarios)" : ""}`}
                    className="peer sr-only"
                  />
                  <span
                    aria-hidden
                    className="flex h-20 w-16 flex-col items-center justify-center rounded-xl border border-line bg-graphite text-bone transition-colors peer-checked:border-brand peer-checked:bg-brand peer-checked:text-white peer-disabled:opacity-40 peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-brand-soft"
                  >
                    <span className="text-[11px] font-semibold uppercase tracking-wide">{d.top}</span>
                    <span className="font-display text-2xl leading-none">{d.day}</span>
                    <span className="text-[11px] text-current/70">{d.closed ? "cerrado" : d.month}</span>
                  </span>
                </label>
              );
            })}
          </div>
          {values.date && (
            <p className="mt-1 text-sm text-bone">
              {upcomingDays(values.date, 1)[0].label.replace(/^./, (c) => c.toUpperCase())}
            </p>
          )}
          <ErrorText id="err-date" message={errors.date} />
          <p id="ayuda-horarios" className="mt-2 text-xs text-ash">
            Lunes a viernes 15:00–21:00 · Sábados 10:00–13:00 y 15:00–21:00 · Para el mismo día se necesitan al menos{" "}
            {MIN_NOTICE_HOURS} horas de anticipación.
          </p>
        </div>

        <div>
          <p className="flex items-center gap-2 text-sm text-ash" id="etiqueta-horario">
            <Clock className="size-4 text-brand" aria-hidden /> Horario de inicio (turno de 1 hora)
          </p>
          {day && !day.closed ? (
            <div
              role="radiogroup"
              aria-labelledby="etiqueta-horario"
              aria-describedby={errors.time ? "err-time" : undefined}
              className="mt-3 grid grid-cols-3 gap-2 sm:grid-cols-5"
            >
              {day.slots.map((slot, i) => {
                const isBooked = booked.includes(slot.time);
                const disabled = slot.disabled || isBooked;
                return (
                  <label key={slot.time} className={cn(disabled ? "cursor-not-allowed" : "cursor-pointer")}>
                    <input
                      id={i === 0 ? "campo-time" : undefined}
                      type="radio"
                      name="time"
                      value={slot.time}
                      disabled={disabled}
                      checked={values.time === slot.time}
                      onChange={() => set("time", slot.time)}
                      className="peer sr-only"
                    />
                    <span
                      title={
                        isBooked
                          ? "Horario ocupado"
                          : slot.reason === "past"
                            ? "Este horario ya pasó"
                            : slot.reason === "notice"
                              ? `Se necesitan ${MIN_NOTICE_HOURS} horas de anticipación`
                              : undefined
                      }
                      className="flex h-12 flex-col items-center justify-center rounded-xl border border-line bg-graphite text-sm text-bone transition-colors peer-checked:border-brand peer-checked:bg-brand peer-checked:text-white peer-disabled:text-ash/50 peer-disabled:line-through peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-brand-soft"
                    >
                      {slot.time}
                      {isBooked && <span className="text-[10px] leading-none no-underline">Ocupado</span>}
                    </span>
                  </label>
                );
              })}
            </div>
          ) : (
            <p className="mt-3 text-sm text-ash">
              {day?.closed ? "No hay horarios ese día." : "Elegí una fecha para ver los horarios."}
            </p>
          )}
          <ErrorText id="err-time" message={errors.time} />

          <p className="mt-3 text-xs text-ash" role="status">
            {availStatus === "disabled" &&
              "Esta web todavía no muestra turnos ocupados: la disponibilidad final la confirma BG Barbería por WhatsApp."}
            {availStatus === "loading" && values.date && availabilityEnabled && "Consultando turnos ocupados…"}
            {availStatus === "error" &&
              "No pudimos consultar los turnos ocupados. Podés enviar igual la solicitud: BG Barbería te confirma por WhatsApp."}
            {availStatus === "ok" && "Los horarios marcados «Ocupado» ya fueron pedidos por otra persona."}
          </p>
          {day && !day.closed && day.slots.some((s) => s.disabled) && (
            <p className="mt-1 text-xs text-ash">Los horarios tachados ya pasaron o no cumplen la anticipación mínima.</p>
          )}
        </div>
      </fieldset>

      {/* 4. Datos */}
      <fieldset className="space-y-5">
        <StepTitle n={4}>Tus datos</StepTitle>
        <div className="grid gap-5 sm:grid-cols-2">
          <div>
            <label htmlFor="campo-name" className="text-sm text-ash">
              Nombre
            </label>
            <input
              id="campo-name"
              type="text"
              autoComplete="name"
              value={values.name}
              onChange={(e) => set("name", e.target.value)}
              aria-invalid={errors.name ? true : undefined}
              aria-describedby={errors.name ? "err-name" : undefined}
              className={inputClass}
            />
            <ErrorText id="err-name" message={errors.name} />
          </div>
          <div>
            <label htmlFor="campo-phone" className="text-sm text-ash">
              Teléfono de contacto
            </label>
            <input
              id="campo-phone"
              type="tel"
              inputMode="tel"
              autoComplete="tel"
              placeholder="Ej.: 260 123-4567"
              value={values.phone}
              onChange={(e) => set("phone", e.target.value)}
              aria-invalid={errors.phone ? true : undefined}
              aria-describedby={errors.phone ? "err-phone" : undefined}
              className={inputClass}
            />
            <ErrorText id="err-phone" message={errors.phone} />
          </div>
        </div>

        {values.mode === "domicilio" && (
          <div>
            <label htmlFor="campo-address" className="text-sm text-ash">
              Dirección exacta (calle, número, barrio y referencias)
            </label>
            <input
              id="campo-address"
              type="text"
              autoComplete="street-address"
              value={values.address}
              onChange={(e) => set("address", e.target.value)}
              aria-invalid={errors.address ? true : undefined}
              aria-describedby={errors.address ? "err-address" : "ayuda-ubicacion"}
              className={inputClass}
            />
            <ErrorText id="err-address" message={errors.address} />
            <div id="ayuda-ubicacion" className="mt-3 flex flex-wrap items-center gap-3">
              {values.coords ? (
                <>
                  <span className="flex items-center gap-2 text-sm text-brand-soft">
                    <Check className="size-4" aria-hidden /> Ubicación agregada
                  </span>
                  <button
                    type="button"
                    onClick={() => setValues((v) => ({ ...v, coords: null }))}
                    className="cursor-pointer text-sm text-ash underline underline-offset-4 hover:text-bone"
                  >
                    Quitar
                  </button>
                </>
              ) : (
                <Button variant="outline" onClick={askLocation} disabled={geo === "loading"} className="h-10 px-4">
                  {geo === "loading" ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <LocateFixed className="size-4" aria-hidden />}
                  Agregar mi ubicación (opcional)
                </Button>
              )}
              <span className="text-xs text-ash" role="status">
                {geo === "denied" && "No diste permiso de ubicación. No hay problema: alcanza con la dirección."}
                {geo === "unsupported" && "Tu navegador no permite obtener la ubicación. Alcanza con la dirección."}
                {geo === "error" && "No pudimos obtener tu ubicación. Alcanza con la dirección."}
                {geo === "idle" && !values.coords && "El navegador te va a pedir permiso. No es obligatorio."}
              </span>
            </div>
          </div>
        )}
      </fieldset>

      <div>
        <Button type="submit" size="lg" className="w-full sm:w-auto">
          Revisar solicitud
        </Button>
        <p className="mt-3 text-xs text-ash">
          Todavía no se envía nada: primero vas a ver un resumen para revisar.
        </p>
      </div>
    </form>
  );
}
