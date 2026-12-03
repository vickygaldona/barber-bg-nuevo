import { Home, MapPin, Store } from "lucide-react";
import { BUSINESS, SCHEDULE_LABELS } from "@/lib/config";
import { SectionHeading, Splatter } from "@/components/ui/graffiti";

export function Attention() {
  return (
    <section aria-labelledby="atencion-titulo" className="relative overflow-hidden border-y border-line bg-coal">
      <Splatter className="-right-4 top-6 size-32 opacity-40" color="var(--color-violet)" />
      <div className="relative mx-auto w-full max-w-6xl px-5 py-20">
        <SectionHeading tag="Modalidades" id="atencion-titulo" title="En el local o a domicilio">
          <p className="mt-5 max-w-md text-ash">
            Atendemos en el local y también vamos a tu domicilio. Al reservar elegís la modalidad que prefieras.
          </p>
        </SectionHeading>

        <div className="relative mt-12 grid gap-6 md:grid-cols-2 md:gap-10">
          {/* Panel "local": pieza en cobalto */}
          <div className="relative -rotate-1 overflow-hidden rounded-3xl bg-gradient-to-br from-brand to-brand-deep p-6 shadow-[6px_6px_0_var(--color-violet)]">
            <Store aria-hidden className="pointer-events-none absolute -bottom-6 -right-6 size-40 text-white/10" strokeWidth={1.5} />
            <h3 className="graffiti-title text-5xl [text-shadow:3px_3px_0_var(--color-brand-deep)]">En el local</h3>
            <p className="mt-3 flex items-start gap-2 text-sm text-white/90">
              <MapPin className="mt-0.5 size-4 shrink-0" aria-hidden /> {BUSINESS.address}
            </p>
            <ul className="relative mt-4 space-y-1.5 text-sm text-white/80">
              {SCHEDULE_LABELS.map((row) => (
                <li key={row.days}>
                  <span className="font-semibold text-white">{row.days}:</span> {row.hours}
                </li>
              ))}
            </ul>
          </div>

          {/* La "o" pintada entre los dos paneles */}
          <span
            aria-hidden
            className="graffiti-title relative z-10 mx-auto -my-9 flex size-16 rotate-6 md:absolute md:left-1/2 md:top-1/2 md:m-0 md:-translate-x-1/2 md:-translate-y-1/2 items-center justify-center rounded-full bg-ink text-4xl ring-4 ring-ink"
          >
            o
          </span>

          {/* Panel "domicilio": pieza en violeta */}
          <div className="relative rotate-1 overflow-hidden rounded-3xl bg-gradient-to-br from-violet to-[#3a1670] p-6 shadow-[6px_6px_0_var(--color-brand)]">
            <Home aria-hidden className="pointer-events-none absolute -bottom-6 -right-6 size-40 text-white/10" strokeWidth={1.5} />
            <h3 className="graffiti-title text-5xl [text-shadow:3px_3px_0_#3a1670]">A domicilio</h3>
            <p className="relative mt-3 text-sm text-white/90">
              Te pedimos la dirección exacta al reservar. Los turnos a domicilio se solicitan en los mismos días y
              horarios de atención.
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
