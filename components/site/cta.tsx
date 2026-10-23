import { ArrowRight, MessageCircle, Plus } from "lucide-react";
import { BUSINESS } from "@/lib/config";
import { buttonClasses } from "@/components/ui/button";

export function CallToAction() {
  return (
    <section aria-labelledby="cta-titulo" className="px-5 py-24">
      <div className="relative mx-auto flex w-full max-w-3xl flex-col gap-y-8 border-y border-gold/30 bg-[radial-gradient(40%_90%_at_25%_0%,rgba(201,162,77,0.14),transparent)] px-6 py-12">
        <Plus className="absolute -left-3 -top-3 size-6 text-gold" strokeWidth={1} aria-hidden />
        <Plus className="absolute -right-3 -top-3 size-6 text-gold" strokeWidth={1} aria-hidden />
        <Plus className="absolute -bottom-3 -left-3 size-6 text-gold" strokeWidth={1} aria-hidden />
        <Plus className="absolute -bottom-3 -right-3 size-6 text-gold" strokeWidth={1} aria-hidden />
        <div aria-hidden className="pointer-events-none absolute -inset-y-6 left-0 w-px border-l border-gold/20" />
        <div aria-hidden className="pointer-events-none absolute -inset-y-6 right-0 w-px border-r border-gold/20" />

        <div className="space-y-3 text-center">
          <h2 id="cta-titulo" className="font-display text-3xl text-bone sm:text-4xl">
            ¿Listo para tu próximo corte?
          </h2>
          <p className="mx-auto max-w-md text-ash">
            Reservá tu turno desde la web o escribinos por WhatsApp y te respondemos para
            coordinar.
          </p>
        </div>

        <div className="flex flex-col items-stretch justify-center gap-3 sm:flex-row sm:items-center">
          <a href="#reservas" className={buttonClasses({ size: "lg" })}>
            Reservar turno <ArrowRight className="size-4" aria-hidden />
          </a>
          <a
            href={BUSINESS.whatsappUrl}
            target="_blank"
            rel="noopener noreferrer"
            className={buttonClasses({ variant: "outline", size: "lg" })}
          >
            <MessageCircle className="size-4" aria-hidden /> Consultar por WhatsApp
            <span className="sr-only"> (se abre en una pestaña nueva)</span>
          </a>
        </div>
      </div>
    </section>
  );
}
