"use client";

import { useEffect, useState } from "react";
import { CalendarDays, MessageCircle } from "lucide-react";
import { BUSINESS } from "@/lib/config";
import { buttonClasses } from "@/components/ui/button";

/**
 * Barra fija abajo, solo en celular: "Reservar" siempre a mano con el pulgar.
 * Se oculta mientras se ve el hero (ahí ya está el botón propio) y mientras se completa el formulario.
 */
export function MobileBookBar() {
  const [heroVisible, setHeroVisible] = useState(true);
  const [bookingVisible, setBookingVisible] = useState(false);

  useEffect(() => {
    const hero = document.getElementById("inicio");
    const booking = document.getElementById("reservas");
    const observers: IntersectionObserver[] = [];
    if (hero) {
      const o = new IntersectionObserver(([e]) => setHeroVisible(e.isIntersecting), {
        // El hero cuenta como "visto" mientras ocupe algo por debajo del 30 % superior de la pantalla
        // (así no molesta el pedacito que queda arriba al saltar a una sección)
        rootMargin: "-30% 0px 0px 0px",
      });
      o.observe(hero);
      observers.push(o);
    }
    if (booking) {
      // Se oculta solo cuando el formulario ocupa el centro de la pantalla (lo estás completando)
      const o = new IntersectionObserver(([e]) => setBookingVisible(e.isIntersecting), {
        rootMargin: "-40% 0px -40% 0px",
      });
      o.observe(booking);
      observers.push(o);
    }
    return () => observers.forEach((o) => o.disconnect());
  }, []);

  const show = !heroVisible && !bookingVisible;

  return (
    <div
      data-visible={show}
      // inert: oculta también para teclado y lectores de pantalla mientras no se ve
      inert={!show}
      className="fixed inset-x-0 bottom-0 z-40 translate-y-full border-t border-line bg-ink/95 px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] opacity-0 transition-[transform,opacity] duration-300 data-[visible=true]:translate-y-0 data-[visible=true]:opacity-100 md:hidden"
    >
      <div className="flex gap-3">
        <a href="#reservas" className={buttonClasses({ size: "lg", className: "flex-1" })}>
          <CalendarDays className="size-4" aria-hidden /> Reservar turno
        </a>
        <a
          href={BUSINESS.whatsappUrl}
          target="_blank"
          rel="noopener noreferrer"
          aria-label="Consultar por WhatsApp (se abre en una pestaña nueva)"
          className={buttonClasses({ variant: "outline", size: "lg", className: "w-12 shrink-0 px-0" })}
        >
          <MessageCircle className="size-5" aria-hidden />
        </a>
      </div>
    </div>
  );
}
