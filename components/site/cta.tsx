import { ArrowRight, MessageCircle } from "lucide-react";
import { BUSINESS } from "@/lib/config";
import { buttonClasses } from "@/components/ui/button";
import { Drip } from "@/components/ui/graffiti";

export function CallToAction() {
  return (
    <section aria-labelledby="cta-titulo" className="px-4 py-16 sm:px-5 sm:py-24">
      <div className="relative mx-auto w-full max-w-3xl overflow-hidden rounded-[2rem] border border-brand/40 bg-gradient-to-br from-brand-deep via-coal to-[#1f0f33] px-6 py-12 text-center sm:px-10 sm:py-14">
        {/* Tag gigante de fondo, como pared pintada */}
        <span
          aria-hidden
          className="font-tag pointer-events-none absolute -right-4 -top-6 select-none text-[9rem] leading-none text-white/[0.06] sm:text-[12rem]"
        >
          BG
        </span>
        <div aria-hidden className="pointer-events-none absolute -bottom-24 -left-20 size-64 rounded-full bg-brand/30 blur-3xl" />

        <div className="relative space-y-4">
          <p className="font-tag -rotate-2 text-3xl text-violet-soft">¿Listo?</p>
          <h2 id="cta-titulo" className="font-display text-[2.4rem] text-bone sm:text-5xl">
            Tu próximo corte empieza acá
          </h2>
          <Drip className="mx-auto" />
          <p className="mx-auto max-w-md text-ash">
            Reservá tu turno desde la web o escribinos por WhatsApp y te respondemos para coordinar.
          </p>
        </div>

        <div className="relative mt-8 flex flex-col items-stretch justify-center gap-3 sm:flex-row sm:items-center">
          <a href="#reservas" className={buttonClasses({ size: "lg" })}>
            Reservar turno <ArrowRight className="size-4" aria-hidden />
          </a>
          <a
            href={BUSINESS.whatsappUrl}
            target="_blank"
            rel="noopener noreferrer"
            className={buttonClasses({ variant: "outline", size: "lg", className: "bg-ink/40" })}
          >
            <MessageCircle className="size-4" aria-hidden /> Consultar por WhatsApp
            <span className="sr-only"> (se abre en una pestaña nueva)</span>
          </a>
        </div>
      </div>
    </section>
  );
}
