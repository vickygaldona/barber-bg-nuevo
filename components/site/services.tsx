"use client";

import type { PointerEvent } from "react";
import { Home, Scissors, Store } from "lucide-react";
import { SERVICES, type Service } from "@/lib/config";
import { SELECT_SERVICE_EVENT, formatARS } from "@/lib/booking";
import { buttonClasses } from "@/components/ui/button";
import { SectionHeading } from "@/components/ui/graffiti";

function ServiceCard({ service, index }: { service: Service; index: number }) {
  const onPointerMove = (e: PointerEvent<HTMLElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    e.currentTarget.style.setProperty("--mx", `${e.clientX - rect.left}px`);
    e.currentTarget.style.setProperty("--my", `${e.clientY - rect.top}px`);
  };

  return (
    <article
      onPointerMove={onPointerMove}
      className="glow-card flex flex-col overflow-hidden rounded-3xl p-6 sm:p-7"
      aria-labelledby={`servicio-${service.id}`}
    >
      <div className="flex items-center justify-between">
        <span className="flex size-11 items-center justify-center rounded-2xl bg-gradient-to-br from-brand to-violet text-white shadow-[0_6px_24px_-6px_rgba(47,91,255,0.9)]">
          <Scissors className="size-5" aria-hidden />
        </span>
        <span aria-hidden className="font-tag text-4xl text-white/10">
          0{index + 1}
        </span>
      </div>
      <h3 id={`servicio-${service.id}`} className="mt-5 font-display text-3xl text-bone">
        {service.name}
      </h3>
      <p className="mt-2 text-sm text-ash">{service.description}</p>

      <dl className="mt-6 space-y-3 border-t border-dashed border-line pt-5">
        <div className="flex items-baseline justify-between gap-4">
          <dt className="flex items-center gap-2 text-sm text-ash">
            <Store className="size-4 text-brand-soft" aria-hidden /> En el local
          </dt>
          <dd className="font-display text-3xl tabular-nums text-bone">{formatARS(service.prices.local)}</dd>
        </div>
        <div className="flex items-baseline justify-between gap-4">
          <dt className="flex items-center gap-2 text-sm text-ash">
            <Home className="size-4 text-violet-soft" aria-hidden /> A domicilio
          </dt>
          <dd className="font-display text-3xl tabular-nums text-bone">{formatARS(service.prices.domicilio)}</dd>
        </div>
      </dl>

      <a
        href="#reservas"
        onClick={() =>
          window.dispatchEvent(new CustomEvent(SELECT_SERVICE_EVENT, { detail: service.id }))
        }
        className={buttonClasses({ variant: "outline", size: "lg", className: "mt-7 w-full" })}
      >
        Reservar {service.name.toLowerCase()}
      </a>
    </article>
  );
}

export function Services() {
  return (
    <section id="servicios" className="spray-bg w-full">
      <div className="mx-auto w-full max-w-6xl px-5 py-20 sm:py-24">
        <SectionHeading tag="Servicios y precios" title="Elegí tu servicio y dónde lo querés">
          <p className="mt-5 max-w-xl text-ash">Precios en pesos argentinos (ARS).</p>
        </SectionHeading>

        <div className="mt-10 grid gap-5 md:mt-12 md:grid-cols-3 md:gap-6">
          {SERVICES.map((service, i) => (
            <ServiceCard key={service.id} service={service} index={i} />
          ))}
        </div>
      </div>
    </section>
  );
}
