import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

// Jueves 15/10/2026 12:00 en Mendoza
const NOW = new Date("2026-10-15T15:00:00Z");

async function loadPanel() {
  vi.resetModules();
  const mod = await import("@/components/panel/barber-panel");
  return mod.BarberPanel;
}

const BOOKINGS = [
  { id: "a1", date: "2026-10-15", time: "16:00", service: "Corte", mode: "En el local", price: 8000, name: "Juan Pérez", phone: "260 420-3037", address: "", coords: "", status: "pendiente" },
  { id: "b2", date: "2026-10-15", time: "18:00", service: "Corte + perfilado", mode: "A domicilio", price: 10500, name: "Pedro", phone: "0260 15 411-2233", address: "Calle Falsa 123", coords: "", status: "confirmado" },
];

describe("toWhatsAppNumber", () => {
  it("arma el número para wa.me desde distintos formatos argentinos", async () => {
    const { toWhatsAppNumber } = await import("@/lib/panel");
    expect(toWhatsAppNumber("260 420-3037")).toBe("5492604203037");
    expect(toWhatsAppNumber("0260 15 420-3037")).toBe("5492604203037");
    expect(toWhatsAppNumber("+54 9 260 420-3037")).toBe("5492604203037");
    expect(toWhatsAppNumber("11 15 2345-6789")).toBe("5491123456789");
  });
});

describe("Panel del barbero", () => {
  let calls: Record<string, unknown>[];

  beforeEach(() => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    vi.setSystemTime(NOW);
    sessionStorage.clear();
    calls = [];
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string, init?: RequestInit) => {
        expect(url).toBe("/api/panel");
        const body = JSON.parse(String(init?.body)) as Record<string, unknown>;
        calls.push(body);
        if (body.pin !== "482915") return new Response(JSON.stringify({ ok: false, error: "pin" }));
        if (body.action === "list") return new Response(JSON.stringify({ ok: true, bookings: body.date === "2026-10-15" ? BOOKINGS : [] }));
        return new Response(JSON.stringify({ ok: true }));
      }),
    );
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("pide PIN, avisa si es incorrecto y con el correcto muestra los turnos de hoy", async () => {
    const BarberPanel = await loadPanel();
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    render(<BarberPanel />);

    await user.type(await screen.findByLabelText("PIN"), "111111");
    await user.click(screen.getByRole("button", { name: "Entrar" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("PIN incorrecto");

    await user.clear(screen.getByLabelText("PIN"));
    await user.type(screen.getByLabelText("PIN"), "482915");
    await user.click(screen.getByRole("button", { name: "Entrar" }));

    expect(await screen.findByText("Juan Pérez")).toBeInTheDocument();
    expect(screen.getByText("Pedro")).toBeInTheDocument();
    expect(screen.getByText(/1 sin confirmar/)).toBeInTheDocument();
    expect(screen.getByText(/^Hoy ·/)).toBeInTheDocument();
    expect(sessionStorage.getItem("bg-panel-pin")).toBe("482915");
  });

  it("confirmar y cancelar cambian el estado del turno", async () => {
    sessionStorage.setItem("bg-panel-pin", "482915");
    const BarberPanel = await loadPanel();
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    render(<BarberPanel />);

    const juan = (await screen.findByText("Juan Pérez")).closest("li") as HTMLElement;
    await user.click(within(juan).getByRole("button", { name: /Confirmar/ }));
    await waitFor(() => expect(calls).toContainEqual({ action: "status", pin: "482915", date: "2026-10-15", id: "a1", status: "confirmado" }));
    expect(within(juan).getByText("Confirmado")).toBeInTheDocument();
    const wa = within(juan).getByRole("link", { name: /Avisarle por WhatsApp/ });
    expect(wa.getAttribute("href")).toMatch(/^https:\/\/wa\.me\/5492604203037\?text=/);
    expect(decodeURIComponent(wa.getAttribute("href") ?? "")).toContain("Te confirmamos tu turno");

    vi.spyOn(window, "confirm").mockReturnValue(true);
    const pedro = screen.getByText("Pedro").closest("li") as HTMLElement;
    await user.click(within(pedro).getByRole("button", { name: /Cancelar/ }));
    await waitFor(() => expect(calls).toContainEqual({ action: "status", pin: "482915", date: "2026-10-15", id: "b2", status: "cancelado" }));
    expect(await screen.findByText(/quedó libre/)).toBeInTheDocument();
    expect(within(pedro).getByRole("button", { name: /Reactivar/ })).toBeInTheDocument();
  });

  it("cambia de día con las flechas", async () => {
    sessionStorage.setItem("bg-panel-pin", "482915");
    const BarberPanel = await loadPanel();
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    render(<BarberPanel />);
    await screen.findByText("Juan Pérez");

    await user.click(screen.getByRole("button", { name: "Día siguiente" }));
    expect(await screen.findByText("No hay turnos para este día.")).toBeInTheDocument();
    expect(calls.at(-1)).toMatchObject({ action: "list", date: "2026-10-16" });
    await user.click(screen.getByRole("button", { name: "Volver a hoy" }));
    expect(await screen.findByText("Juan Pérez")).toBeInTheDocument();
  });

  it("si la base de datos no está conectada, lo avisa", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify({ ok: false, error: "not-configured" }), { status: 503 })));
    const BarberPanel = await loadPanel();
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    render(<BarberPanel />);
    await user.type(await screen.findByLabelText("PIN"), "482915");
    await user.click(screen.getByRole("button", { name: "Entrar" }));
    expect(await screen.findByText(/Falta conectar la base de datos/)).toBeInTheDocument();
  });
});
