import { Home, Store } from "lucide-react";
import { BUSINESS, SCHEDULE_LABELS } from "@/lib/config";

export function Attention() {
  return (
    <section aria-labelledby="atencion-titulo" className="border-y border-line bg-coal">
      <div className="mx-auto grid w-full max-w-6xl gap-10 px-5 py-20 md:grid-cols-2">
        <div>
          <p className="text-xs uppercase tracking-[0.32em] text-gold-soft">Modalidades</p>
          <h2 id="atencion-titulo" className="mt-3 font-display text-4xl text-bone">
            En el local o a domicilio
          </h2>
          <p className="mt-4 max-w-md text-ash">
            Atendemos en el local y también vamos a tu domicilio. Al reservar elegís la modalidad
            que prefieras.
          </p>
        </div>

        <div className="space-y-6">
          <div className="flex gap-4">
            <Store className="mt-1 size-6 shrink-0 text-gold" aria-hidden />
            <div>
              <h3 className="font-display text-xl text-bone">En el local</h3>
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
          <div className="flex gap-4">
            <Home className="mt-1 size-6 shrink-0 text-gold" aria-hidden />
            <div>
              <h3 className="font-display text-xl text-bone">A domicilio</h3>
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
