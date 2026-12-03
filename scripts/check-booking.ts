import assert from "node:assert/strict";
import {
  EMPTY_VALUES,
  buildWhatsAppMessage,
  buildWhatsAppUrl,
  formatARS,
  getBusinessNow,
  getDaySlots,
  getScheduledTimes,
  validateBooking,
  type BookingValues,
} from "../lib/booking";

// Miércoles 14/10/2026 13:00 hora de Mendoza (UTC-3) = 16:00 UTC
const now = new Date("2026-10-14T16:00:00Z");
assert.deepEqual(getBusinessNow(now), { date: "2026-10-14", minutes: 13 * 60 });

// Horarios por día
assert.deepEqual(getScheduledTimes("2026-10-14"), ["15:00", "16:00", "17:00", "18:00", "19:00", "20:00"]); // miércoles
assert.deepEqual(getScheduledTimes("2026-10-17"), ["10:00", "11:00", "12:00", "15:00", "16:00", "17:00", "18:00", "19:00", "20:00"]); // sábado
assert.deepEqual(getScheduledTimes("2026-10-18"), []); // domingo
assert.equal(getDaySlots("2026-10-18", now).closed, true);

// Anticipación: a las 13:00, el turno de 15:00 es válido (exactamente 2 h)
const today = getDaySlots("2026-10-14", now).slots;
assert.equal(today.find((s) => s.time === "15:00")?.disabled, false);
// A las 13:01 ya no
const now1301 = new Date("2026-10-14T16:01:00Z");
assert.equal(getDaySlots("2026-10-14", now1301).slots.find((s) => s.time === "15:00")?.reason, "notice");
// A las 16:30 los turnos de 15:00 y 16:00 ya pasaron
const now1630 = new Date("2026-10-14T19:30:00Z");
assert.equal(getDaySlots("2026-10-14", now1630).slots.find((s) => s.time === "16:00")?.reason, "past");
// Día pasado
assert.equal(getDaySlots("2026-10-13", now).slots.every((s) => s.reason === "past"), true);
// Mañana: todo disponible
assert.equal(getDaySlots("2026-10-15", now).slots.every((s) => !s.disabled), true);
// Cerca de medianoche UTC sigue valiendo la fecha de Mendoza: 02:00 UTC del 15 = 23:00 del 14
assert.equal(getBusinessNow(new Date("2026-10-15T02:00:00Z")).date, "2026-10-14");

// Precios
assert.equal(formatARS(6500), "$ 6.500");
assert.equal(formatARS(8700), "$ 8.700");

// Validaciones
const ok: BookingValues = {
  ...EMPTY_VALUES,
  mode: "domicilio",
  service: "corte-perfilado",
  date: "2026-10-15",
  time: "16:00",
  name: "Juan Pérez",
  phone: "260 420-3037",
  address: "Calle Falsa 123, San Rafael",
};
assert.deepEqual(validateBooking(ok, now), {});
assert.ok(validateBooking({ ...ok, address: "" }, now).address);
assert.equal(validateBooking({ ...ok, mode: "local", address: "" }, now).address, undefined);
assert.ok(validateBooking({ ...ok, date: "2026-10-18" }, now).date); // domingo
assert.ok(validateBooking({ ...ok, date: "2026-10-13" }, now).date); // pasado
assert.ok(validateBooking({ ...ok, date: "2026-10-14", time: "14:00" }, now).time); // fuera de horario
assert.ok(validateBooking({ ...ok, date: "2026-10-14", time: "15:00" }, now1301).time); // sin anticipación
assert.ok(validateBooking({ ...ok, date: "2026-10-17", time: "13:00" }, now).time); // sábado 13:00 no existe
assert.ok(validateBooking({ ...ok, phone: "123" }, now).phone);
assert.ok(validateBooking({ ...ok, name: " " }, now).name);
assert.ok(validateBooking(EMPTY_VALUES, now).mode);

// Mensaje de WhatsApp
const msg = buildWhatsAppMessage({ ...ok, coords: { lat: -34.6177, lng: -68.3301 } });
for (const piece of ["Corte + perfilado", "A domicilio", "$ 10.500", "jueves", "16:00", "Juan Pérez", "260 420-3037", "Calle Falsa 123", "google.com/maps?q=-34.617700,-68.330100"]) {
  assert.ok(msg.includes(piece), `falta "${piece}" en el mensaje`);
}
assert.ok(!/confirmad/i.test(msg.replace("que me confirmen", "")), "el mensaje no debe afirmar que el turno está confirmado");
const localMsg = buildWhatsAppMessage({ ...ok, mode: "local", service: "corte" });
assert.ok(localMsg.includes("$ 8.000") && !localMsg.includes("Dirección"));
assert.ok(buildWhatsAppUrl(msg).startsWith("https://wa.me/5492604203037?text="));

console.log("✔ check-booking: todas las verificaciones pasaron");
