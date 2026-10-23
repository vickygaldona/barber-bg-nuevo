import { BookingForm } from "@/components/site/booking-form";

export function BookingSection() {
  return (
    <section id="reservas" className="mx-auto w-full max-w-4xl px-5 py-24">
      <p className="text-xs uppercase tracking-[0.32em] text-gold-soft">Reservas</p>
      <h2 className="mt-3 font-display text-4xl text-bone sm:text-5xl">Solicitá tu turno</h2>
      <p className="mt-4 max-w-xl text-ash">
        Completá los datos y revisá el resumen. Tu solicitud se envía por WhatsApp y el turno queda confirmado cuando
        BG Barbería te responda.
      </p>
      <div className="mt-10">
        <BookingForm />
      </div>
    </section>
  );
}
