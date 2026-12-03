"use client";

import { useEffect, useState } from "react";
import { Menu, X } from "lucide-react";
import { BUSINESS } from "@/lib/config";
import { buttonClasses } from "@/components/ui/button";

const NAV = [
  { href: "#inicio", label: "Inicio" },
  { href: "#servicios", label: "Servicios" },
  { href: "#reservas", label: "Reservas" },
  { href: "#contacto", label: "Contacto" },
];

export function Header() {
  const [open, setOpen] = useState(false);
  // Mientras se ve el hero (la máquina) el menú va sin blur: el blur sobre un canvas que cambia
  // en cada cuadro es lo más caro de dibujar en un celular. Se activa recién al salir del hero.
  const [overHero, setOverHero] = useState(true);

  useEffect(() => {
    const hero = document.getElementById("inicio");
    if (!hero) return;
    const observer = new IntersectionObserver(([entry]) => setOverHero(entry.isIntersecting), {
      rootMargin: "-64px 0px 0px 0px",
    });
    observer.observe(hero);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (!open) return;
    // Con el menú abierto en el celu, la página de atrás no se mueve
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const restore = () => {
      document.body.style.overflow = prevOverflow;
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => {
      restore();
      window.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <header className={`fixed inset-x-0 top-0 z-50 border-b border-white/5 ${
        overHero ? "bg-ink" : "bg-ink/80 backdrop-blur-md"
      }`}>
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between pl-4 pr-2 sm:px-5">
        <a
          href="#inicio"
          aria-label="BG Barbería, ir al inicio"
          className="flex items-center gap-3"
          onClick={() => setOpen(false)}
        >
          <span className="flex items-baseline gap-2">
            <span className="font-tag neon text-[1.9rem] text-bone">BG</span>
            <span className="font-display text-lg tracking-[0.2em] text-brand-soft">Barbería</span>
          </span>
        </a>

        <nav aria-label="Principal" className="hidden items-center gap-8 md:flex">
          {NAV.map((item) => (
            <a
              key={item.href}
              href={item.href}
              className="text-sm font-medium text-ash transition-colors hover:text-bone"
            >
              {item.label}
            </a>
          ))}
          <a href="#reservas" className={buttonClasses({ size: "md", className: "h-10 px-5" })}>
            Reservar turno
          </a>
        </nav>

        <button
          type="button"
          className="inline-flex size-11 items-center justify-center rounded-full text-bone hover:bg-white/5 md:hidden"
          aria-expanded={open}
          aria-controls="menu-movil"
          aria-label={open ? "Cerrar menú" : "Abrir menú"}
          onClick={() => setOpen((v) => !v)}
        >
          {open ? <X className="size-6" aria-hidden /> : <Menu className="size-6" aria-hidden />}
        </button>
      </div>

      {open && (
        <nav
          id="menu-movil"
          aria-label="Principal (móvil)"
          className="spray-bg h-[calc(100svh-4rem)] overflow-y-auto border-t border-white/5 bg-ink px-6 pb-[max(2rem,env(safe-area-inset-bottom))] pt-4 md:hidden"
        >
          <ul className="flex flex-col">
            {NAV.map((item, i) => (
              <li key={item.href}>
                <a
                  href={item.href}
                  onClick={() => setOpen(false)}
                  className="flex items-baseline gap-4 border-b border-line py-5 font-display text-4xl text-bone active:text-brand-soft"
                >
                  <span className="font-tag text-lg normal-case text-violet-soft">0{i + 1}</span>
                  {item.label}
                </a>
              </li>
            ))}
          </ul>
          <a
            href="#reservas"
            onClick={() => setOpen(false)}
            className={buttonClasses({ size: "lg", className: "mt-8 w-full" })}
          >
            Reservar turno
          </a>
          <a
            href={BUSINESS.whatsappUrl}
            target="_blank"
            rel="noopener noreferrer"
            className={buttonClasses({ variant: "outline", size: "lg", className: "mt-3 w-full" })}
          >
            Consultar por WhatsApp
          </a>
          <p className="font-tag mt-10 -rotate-2 text-center text-3xl text-brand-soft">{BUSINESS.tagline}</p>
        </nav>
      )}
    </header>
  );
}