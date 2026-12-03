import { BookingForm } from "@/components/site/booking-form";
import { SectionHeading } from "@/components/ui/graffiti";

export function BookingSection() {
  return (
    <section id="reservas" className="mx-auto w-full max-w-4xl px-4 py-20 sm:px-5 sm:py-24">
      <SectionHeading tag="Reservas" title="Solicitá tu turno" className="px-1 sm:px-0">
        <p className="mt-5 max-w-xl text-ash">
          Completá los datos y revisá el resumen. Tu solicitud se envía por WhatsApp y el turno queda confirmado
          cuando BG Barbería te responda.
        </p>
      </SectionHeading>
      <div className="mt-10">
        <BookingForm />
      </div>
    </section>
  );
}
