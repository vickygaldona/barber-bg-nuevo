import type { NextRequest } from "next/server";
import { isValidDateString } from "@/lib/booking";
import { bookedTimes, createTurno, getKV } from "@/lib/turnos-store";

const json = (data: unknown, status = 200) =>
  Response.json(data, { status, headers: { "Cache-Control": "no-store" } });

/** Horarios ocupados de un día: GET /api/turnos?date=YYYY-MM-DD */
export async function GET(request: NextRequest) {
  const date = request.nextUrl.searchParams.get("date") ?? "";
  if (!isValidDateString(date)) return json({ ok: false, error: "invalid" }, 400);
  const kv = await getKV();
  if (!kv) return json({ ok: false, error: "not-configured" }, 503);
  try {
    return json({ ok: true, booked: await bookedTimes(kv, date) });
  } catch {
    return json({ ok: false, error: "server" }, 500);
  }
}

/** Nueva solicitud de turno (queda "pendiente" y tacha el horario): POST /api/turnos */
export async function POST(request: NextRequest) {
  const kv = await getKV();
  if (!kv) return json({ ok: false, error: "not-configured" }, 503);
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return json({ ok: false, error: "invalid" }, 400);
  }
  const ip = (request.headers.get("x-forwarded-for") ?? "").split(",")[0].trim() || "sin-ip";
  try {
    const res = await createTurno(kv, body, new Date(), ip);
    if (res.ok) return json({ ok: true });
    return json(res, res.error === "taken" ? 409 : res.error === "rate" ? 429 : 400);
  } catch {
    return json({ ok: false, error: "server" }, 500);
  }
}
