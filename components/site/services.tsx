"use client";

import { Home, Scissors, Store } from "lucide-react";
import { SERVICES, type Service } from "@/lib/config";
import { SELECT_SERVICE_EVENT, formatARS } from "@/lib/booking";
import { buttonClasses } from "@/components/ui/button";
import { SectionHeading, Splatter } from "@/components/ui/graffiti";
import { cn } from "@/lib/utils";

// Cada tarjeta queda pegada a la pared con una inclinación distinta, como stickers.
const TILT = ["-rotate-[1.5deg]", "rotate-[1.2deg]", "-rotate-[0.8deg]"];

function PriceBlock({ label, price, icon, accent }: { label: string; price: number; icon: React.ReactNode; accent: "brand" | "violet" }) {
  return (
    <div
      className={cn(
        "flex flex-col gap-2 rounded-2xl border-2 p-3",
        accent === "brand" ? "border-brand/50 bg-brand/10" : "border-violet/50 bg-violet/10",
      )}
    >
      <dt className={cn("flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider", accent === "brand" ? "text-brand-soft" : "text-violet-soft")}>
        {icon} {label}
      </dt>
      <dd className="whitespace-nowrap font-tag text-[1.75rem] leading-none text-bone sm:text-[2rem] md:text-[1.45rem] xl:text-[1.7rem]">{formatARS(price)}</dd>
    </div>
  );
}

function ServiceCard({ service, index }: { service: Service; index: number }) {
  const combo = service.id === "corte-perfilado";
  return (
    <article
      className={cn("sticker flex flex-col rounded-3xl p-5 pt-7 transition-transform duration-300 sm:p-6 sm:pt-8 md:hover:rotate-0", TILT[index % TILT.length])}
      aria-labelledby={`servicio-${service.id}`}
    >
      <span aria-hidden className="tape" />
      {combo && (
        <span className="absolute -right-2 -top-4 rotate-6 rounded-full bg-violet px-3 py-1 font-tag text-xl text-white shadow-[2px_2px_0_var(--color-brand)]">
          Combo
        </span>
      )}

      <div className="flex items-start justify-between gap-3">
        <h3 id={`servicio-${service.id}`} className="graffiti-title text-[2.4rem] [text-shadow:2px_2px_0_var(--color-brand),0_0_18px_rgba(47,91,255,0.4)]">
          {service.name}
        </h3>
        <span className="flex size-11 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-brand to-violet text-white">
          <Scissors className="size-5" aria-hidden />
        </span>
      </div>
      <p className="mt-2 text-sm text-ash">{service.description}</p>

      <dl className="mt-5 grid grid-cols-2 gap-3">
        <PriceBlock label="Local" price={service.prices.local} accent="brand" icon={<Store className="size-3.5" aria-hidden />} />
        <PriceBlock label="Domicilio" price={service.prices.domicilio} accent="violet" icon={<Home className="size-3.5" aria-hidden />} />
      </dl>

      <a
        href="#reservas"
        onClick={() => window.dispatchEvent(new CustomEvent(SELECT_SERVICE_EVENT, { detail: service.id }))}
        className={buttonClasses({ size: "lg", className: "mt-6 w-full" })}
      >
        Reservar {service.name.toLowerCase()}
      </a>
    </article>
  );
}

export function Services() {
  return (
    <section id="servicios" className="wall-bg relative w-full overflow-hidden">
      {/* Tag gigante de fondo, como pared pintada */}
      <span
        aria-hidden
        className="font-tag pointer-events-none absolute -right-6 top-10 select-none text-[11rem] leading-none text-white/[0.04] sm:text-[18rem]"
      >
        Cuts
      </span>
      <Splatter className="-left-6 top-24 size-28 opacity-50" />
      <Splatter className="bottom-10 right-0 size-24 rotate-90 opacity-40" color="var(--color-violet)" />

      <div className="relative mx-auto w-full max-w-6xl px-5 py-20 sm:py-24">
        <SectionHeading tag="Servicios y precios" title="Elegí tu servicio y dónde lo querés">
          <p className="mt-5 max-w-xl text-ash">Precios en pesos argentinos (ARS).</p>
        </SectionHeading>

        <div className="mt-14 grid gap-10 md:grid-cols-3 md:gap-6">
          {SERVICES.map((service, i) => (
            <ServiceCard key={service.id} service={service} index={i} />
          ))}
        </div>
      </div>
    </section>
  );
}
