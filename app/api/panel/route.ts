import type { NextRequest } from "next/server";
import { checkPin, getKV, listTurnos, setTurnoStatus } from "@/lib/turnos-store";

const json = (data: unknown, status = 200) =>
  Response.json(data, { status, headers: { "Cache-Control": "no-store" } });

/**
 * Panel del barbero. POST /api/panel con { pin, action: "list", date } o { pin, action: "status", date, id, status }.
 * El PIN se compara con la variable PANEL_PIN de Vercel (solo existe en el servidor).
 */
export async function POST(request: NextRequest) {
  const kv = await getKV();
  if (!kv) return json({ ok: false, error: "not-configured" }, 503);
  let d: Record<string, unknown>;
  try {
    d = (await request.json()) as Record<string, unknown>;
  } catch {
    return json({ ok: false, error: "invalid" }, 400);
  }
  try {
    const pin = await checkPin(kv, d.pin, process.env.PANEL_PIN);
    if (pin !== "ok") return json({ ok: false, error: pin }, pin === "no-pin" ? 503 : 401);

    const date = typeof d.date === "string" ? d.date : "";
    if (d.action === "list") return json({ ok: true, bookings: await listTurnos(kv, date) });
    if (d.action === "status") {
      const res = await setTurnoStatus(kv, date, typeof d.id === "string" ? d.id : "", d.status);
      return json(res, res.ok ? 200 : res.error === "taken" ? 409 : 400);
    }
    return json({ ok: false, error: "invalid" }, 400);
  } catch {
    return json({ ok: false, error: "server" }, 500);
  }
}
