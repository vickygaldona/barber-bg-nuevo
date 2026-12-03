import { Home, Store } from "lucide-react";
import { BUSINESS, SCHEDULE_LABELS } from "@/lib/config";
import { SectionHeading } from "@/components/ui/graffiti";

export function Attention() {
  return (
    <section aria-labelledby="atencion-titulo" className="relative border-y border-line bg-coal">
      <div className="mx-auto grid w-full max-w-6xl gap-10 px-5 py-20 md:grid-cols-2">
        <SectionHeading tag="Modalidades" id="atencion-titulo" title="En el local o a domicilio">
          <p className="mt-5 max-w-md text-ash">
            Atendemos en el local y también vamos a tu domicilio. Al reservar elegís la modalidad
            que prefieras.
          </p>
        </SectionHeading>

        <div className="space-y-4">
          <div className="flex gap-4 rounded-3xl border border-line bg-graphite/60 p-5">
            <span className="flex size-11 shrink-0 items-center justify-center rounded-2xl bg-brand/15 text-brand-soft">
              <Store className="size-5" aria-hidden />
            </span>
            <div>
              <h3 className="font-display text-2xl text-bone">En el local</h3>
              <p className="mt-1 text-sm text-ash">{BUSINESS.address}</p>
              <ul className="mt-3 space-y-1 text-sm text-ash">
                {SCHEDULE_LABELS.map((row) => (
                  <li key={row.days}>
                    <span className="text-bone">{row.days}:</span> {row.hours}
                  </li>
                ))}
              </ul>
            </div>
          </div>
          <div className="flex gap-4 rounded-3xl border border-line bg-graphite/60 p-5">
            <span className="flex size-11 shrink-0 items-center justify-center rounded-2xl bg-violet/20 text-violet-soft">
              <Home className="size-5" aria-hidden />
            </span>
            <div>
              <h3 className="font-display text-2xl text-bone">A domicilio</h3>
              <p className="mt-1 text-sm text-ash">
                Te pedimos la dirección exacta al reservar. Los turnos a domicilio se solicitan en
                los mismos días y horarios de atención.
              </p>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
