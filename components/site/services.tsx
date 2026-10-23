"use client";

import type { PointerEvent } from "react";
import { Home, Scissors, Store } from "lucide-react";
import { SERVICES, type Service } from "@/lib/config";
import { SELECT_SERVICE_EVENT, formatARS } from "@/lib/booking";
import { buttonClasses } from "@/components/ui/button";

function ServiceCard({ service }: { service: Service }) {
  const onPointerMove = (e: PointerEvent<HTMLElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    e.currentTarget.style.setProperty("--mx", `${e.clientX - rect.left}px`);
    e.currentTarget.style.setProperty("--my", `${e.clientY - rect.top}px`);
  };

  return (
    <article
      onPointerMove={onPointerMove}
      className="glow-card flex flex-col rounded-2xl p-7"
      aria-labelledby={`servicio-${service.id}`}
    >
      <Scissors className="size-6 text-gold" aria-hidden />
      <h3 id={`servicio-${service.id}`} className="mt-5 font-display text-2xl text-bone">
        {service.name}
      </h3>
      <p className="mt-2 text-sm text-ash">{service.description}</p>

      <dl className="mt-7 space-y-3 border-t border-line pt-6">
        <div className="flex items-baseline justify-between gap-4">
          <dt className="flex items-center gap-2 text-sm text-ash">
            <Store className="size-4 text-gold" aria-hidden /> En el local
          </dt>
          <dd className="font-display text-2xl text-bone">{formatARS(service.prices.local)}</dd>
        </div>
        <div className="flex items-baseline justify-between gap-4">
          <dt className="flex items-center gap-2 text-sm text-ash">
            <Home className="size-4 text-gold" aria-hidden /> A domicilio
          </dt>
          <dd className="font-display text-2xl text-bone">{formatARS(service.prices.domicilio)}</dd>
        </div>
      </dl>

      <a
        href="#reservas"
        onClick={() =>
          window.dispatchEvent(new CustomEvent(SELECT_SERVICE_EVENT, { detail: service.id }))
        }
        className={buttonClasses({ variant: "outline", className: "mt-8 w-full" })}
      >
        Reservar {service.name.toLowerCase()}
      </a>
    </article>
  );
}

export function Services() {
  return (
    <section id="servicios" className="mx-auto w-full max-w-6xl px-5 py-24">
      <p className="text-xs uppercase tracking-[0.32em] text-gold-soft">Servicios y precios</p>
      <h2 className="mt-3 max-w-2xl font-display text-4xl text-bone sm:text-5xl">
        Elegí tu servicio y dónde lo querés
      </h2>
      <p className="mt-4 max-w-xl text-ash">Precios en pesos argentinos (ARS).</p>

      <div className="mt-12 grid gap-6 md:grid-cols-3">
        {SERVICES.map((service) => (
          <ServiceCard key={service.id} service={service} />
        ))}
      </div>
    </section>
  );
}
