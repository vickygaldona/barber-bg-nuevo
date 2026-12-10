import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

// Miércoles 14/10/2026 13:00 en Mendoza (UTC-3)
const NOW = new Date("2026-10-14T16:00:00Z");

async function loadForm() {
  vi.resetModules();
  const mod = await import("@/components/site/booking-form");
  return mod.BookingForm;
}

function pickDate(date: string) {
  const input = document.querySelector(`input[name="date"][value="${date}"]`) as HTMLInputElement | null;
  if (!input) throw new Error(`No se ofrece el día ${date}`);
  fireEvent.click(input);
}

function fillBasics(user: ReturnType<typeof userEvent.setup>) {
  return async (opts: { mode: "En el local" | "A domicilio"; service: "corte" | "perfilado" | "corte-perfilado"; date: string; time: string }) => {
    await user.click(screen.getByLabelText(new RegExp(opts.mode)));
    await user.click(document.querySelector(`input[name="service"][value="${opts.service}"]`) as HTMLElement);
    pickDate(opts.date);
    await user.click(await screen.findByRole("radio", { name: new RegExp(opts.time) }));
    await user.type(screen.getByLabelText("Nombre"), "Juan Pérez");
    await user.type(screen.getByLabelText("Teléfono de contacto"), "260 420-3037");
  };
}

describe("BookingForm (turnos online apagados)", () => {
  beforeEach(() => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    vi.setSystemTime(NOW);
    vi.unstubAllEnvs();
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it("valida campos obligatorios", async () => {
    const BookingForm = await loadForm();
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    render(<BookingForm />);
    await user.click(screen.getByRole("button", { name: "Revisar solicitud" }));
    expect(screen.getByText(/Elegí si querés la atención/)).toBeInTheDocument();
    expect(screen.getByText("Elegí un servicio.")).toBeInTheDocument();
    expect(screen.getByText("Elegí una fecha.")).toBeInTheDocument();
    expect(screen.getByText("Ingresá tu nombre.")).toBeInTheDocument();
  });

  it("informa honestamente que no hay turnos ocupados conectados", async () => {
    const BookingForm = await loadForm();
    render(<BookingForm />);
    expect(screen.getByText(/todavía no muestra turnos ocupados/)).toBeInTheDocument();
  });

  it("domingo: muestra cerrado y no ofrece horarios", async () => {
    const BookingForm = await loadForm();
    render(<BookingForm />);
    const sunday = screen.getByRole("radio", { name: /domingo 18 de octubre/ });
    expect(sunday).toBeDisabled();
    expect(sunday).toHaveAccessibleName(/cerrado/);
    expect(screen.queryAllByRole("radio", { name: /^\d\d:\d\d/ })).toHaveLength(0);
  });

  it("hoy: deshabilita horarios sin 2 h de anticipación (a las 13:00 solo desde las 15:00)", async () => {
    const BookingForm = await loadForm();
    render(<BookingForm />);
    pickDate("2026-10-14");
    expect(await screen.findByRole("radio", { name: /15:00/ })).toBeEnabled();
    vi.setSystemTime(new Date("2026-10-14T16:05:00Z"));
    await vi.advanceTimersByTimeAsync(31_000);
    expect(screen.getByRole("radio", { name: /15:00/ })).toBeDisabled();
  });

  it("cada día muestra el día de la semana correcto, empezando por hoy", async () => {
    const BookingForm = await loadForm();
    render(<BookingForm />);
    // Hoy es miércoles 14/10/2026 en Mendoza
    expect(screen.getByRole("radio", { name: /^miércoles 14 de octubre/ })).toBeEnabled();
    expect(screen.getByRole("radio", { name: /^jueves 15 de octubre/ })).toBeEnabled();
    expect(screen.getByRole("radio", { name: /^viernes 16 de octubre/ })).toBeEnabled();
    expect(screen.queryByRole("radio", { name: /13 de octubre/ })).toBeNull();
    pickDate("2026-10-16");
    expect(await screen.findByText("Viernes 16 de octubre")).toBeInTheDocument();
  });

  it("sábado muestra turnos de mañana y tarde", async () => {
    const BookingForm = await loadForm();
    render(<BookingForm />);
    pickDate("2026-10-17");
    expect(await screen.findByRole("radio", { name: /10:00/ })).toBeEnabled();
    expect(screen.getByRole("radio", { name: /12:00/ })).toBeEnabled();
    expect(screen.queryByRole("radio", { name: /13:00/ })).toBeNull();
    expect(screen.getByRole("radio", { name: /15:00/ })).toBeEnabled();
  });

  it("flujo completo a domicilio: valida dirección, resumen, abre WhatsApp y no dice 'confirmado'", async () => {
    const BookingForm = await loadForm();
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    const open = vi.spyOn(window, "open").mockReturnValue(null);
    render(<BookingForm />);

    await fillBasics(user)({ mode: "A domicilio", service: "corte-perfilado", date: "2026-10-15", time: "16:00" });

    await user.click(screen.getByRole("button", { name: "Revisar solicitud" }));
    expect(screen.getByText(/necesitamos tu dirección exacta/)).toBeInTheDocument();

    await user.type(screen.getByLabelText(/Dirección exacta/), "Calle Falsa 123, San Rafael");
    await user.click(screen.getByRole("button", { name: "Revisar solicitud" }));

    // Resumen
    expect(await screen.findByText("Revisá tu solicitud")).toBeInTheDocument();
    const summary = screen.getByRole("heading", { name: "Revisá tu solicitud" }).parentElement!;
    expect(within(summary).getByText("$ 10.500")).toBeInTheDocument();
    expect(within(summary).getByText("A domicilio")).toBeInTheDocument();
    expect(within(summary).getByText("Calle Falsa 123, San Rafael")).toBeInTheDocument();
    expect(open).not.toHaveBeenCalled(); // nada se abre antes de confirmar

    await user.click(screen.getByRole("button", { name: "Confirmar por WhatsApp" }));
    expect(open).toHaveBeenCalledTimes(1);
    const url = String(open.mock.calls[0][0]);
    expect(url.startsWith("https://wa.me/5492604203037?text=")).toBe(true);
    const text = decodeURIComponent(url.split("?text=")[1]);
    for (const piece of ["Corte + perfilado", "A domicilio", "$ 10.500", "16:00", "Juan Pérez", "260 420-3037", "Calle Falsa 123"]) {
      expect(text).toContain(piece);
    }

    expect(screen.getByText(/no está confirmado/)).toBeInTheDocument();
    expect(screen.getByText(/no guarda turnos/)).toBeInTheDocument();
  });

  it("en el local no pide dirección y usa el precio del local", async () => {
    const BookingForm = await loadForm();
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    const open = vi.spyOn(window, "open").mockReturnValue(null);
    render(<BookingForm />);
    await fillBasics(user)({ mode: "En el local", service: "corte", date: "2026-10-15", time: "15:00" });
    expect(screen.queryByLabelText(/Dirección exacta/)).toBeNull();
    await user.click(screen.getByRole("button", { name: "Revisar solicitud" }));
    expect(await screen.findByText("$ 8.000")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Confirmar por WhatsApp" }));
    const text = decodeURIComponent(String(open.mock.calls[0][0]).split("?text=")[1]);
    expect(text).toContain("$ 8.000");
    expect(text).not.toContain("Dirección");
  });

  it("la ubicación es opcional y pide permiso solo al pulsar el botón", async () => {
    const BookingForm = await loadForm();
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    const getCurrentPosition = vi.fn((ok: PositionCallback) =>
      ok({ coords: { latitude: -34.6177, longitude: -68.3301 } } as GeolocationPosition),
    );
    Object.defineProperty(navigator, "geolocation", { value: { getCurrentPosition }, configurable: true });
    render(<BookingForm />);
    await user.click(screen.getByLabelText(/A domicilio/));
    expect(getCurrentPosition).not.toHaveBeenCalled();
    await user.click(screen.getByRole("button", { name: /Agregar mi ubicación/ }));
    expect(getCurrentPosition).toHaveBeenCalledTimes(1);
    expect(await screen.findByText("Ubicación agregada")).toBeInTheDocument();
  });
});

describe("BookingForm (con /api/turnos simulado)", () => {
  beforeEach(() => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    vi.setSystemTime(NOW);
    vi.stubEnv("NEXT_PUBLIC_TURNOS", "on");
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("marca como ocupados los horarios que devuelve el servidor", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify({ ok: true, booked: ["16:00"] }))));
    const BookingForm = await loadForm();
    render(<BookingForm />);
    pickDate("2026-10-15");
    await waitFor(() => expect(screen.getByRole("radio", { name: /16:00/ })).toBeDisabled());
    expect(screen.getByRole("radio", { name: /17:00/ })).toBeEnabled();
  });

  it("si el servidor falla, avisa y deja enviar la solicitud", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => { throw new Error("red"); }));
    const BookingForm = await loadForm();
    render(<BookingForm />);
    pickDate("2026-10-15");
    expect(await screen.findByText(/No pudimos consultar los turnos ocupados/)).toBeInTheDocument();
    expect(screen.getByRole("radio", { name: /16:00/ })).toBeEnabled();
  });

  it("si al guardar el horario ya fue tomado, vuelve al formulario sin abrir WhatsApp", async () => {
    const fetchMock = vi.fn(async (_url: string, init?: RequestInit) =>
      init?.method === "POST"
        ? new Response(JSON.stringify({ ok: false, error: "taken" }), { status: 409 })
        : new Response(JSON.stringify({ ok: true, booked: [] })),
    );
    vi.stubGlobal("fetch", fetchMock);
    const open = vi.spyOn(window, "open").mockReturnValue(null);
    const BookingForm = await loadForm();
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    render(<BookingForm />);
    await fillBasics(user)({ mode: "En el local", service: "corte", date: "2026-10-15", time: "16:00" });
    await user.click(screen.getByRole("button", { name: "Revisar solicitud" }));
    await user.click(await screen.findByRole("button", { name: "Confirmar por WhatsApp" }));
    expect(await screen.findByText(/se acaba de ocupar/)).toBeInTheDocument();
    expect(open.mock.calls.some(([u]) => String(u).includes("wa.me"))).toBe(false);
    expect(fetchMock).toHaveBeenCalledWith("/api/turnos", expect.objectContaining({ method: "POST" }));
  });

  it("si guarda bien, lo informa como 'pendiente' y abre WhatsApp", async () => {
    vi.stubGlobal("fetch", vi.fn(async (_u: string, init?: RequestInit) =>
      init?.method === "POST" ? new Response(JSON.stringify({ ok: true })) : new Response(JSON.stringify({ ok: true, booked: [] })),
    ));
    const open = vi.spyOn(window, "open").mockReturnValue(null);
    const BookingForm = await loadForm();
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    render(<BookingForm />);
    await fillBasics(user)({ mode: "En el local", service: "corte", date: "2026-10-15", time: "16:00" });
    await user.click(screen.getByRole("button", { name: "Revisar solicitud" }));
    await user.click(await screen.findByRole("button", { name: "Confirmar por WhatsApp" }));
    expect(await screen.findByText(/quedó registrada como pendiente/)).toBeInTheDocument();
    expect(open.mock.calls.filter(([u]) => String(u).includes("wa.me"))).toHaveLength(1);
  });
});
