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
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  return (
    <header className={`fixed inset-x-0 top-0 z-50 border-b border-white/5 ${
        overHero ? "bg-ink" : "bg-ink/80 backdrop-blur-md"
      }`}>
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-5">
        <a
          href="#inicio"
          aria-label="BG Barbería, ir al inicio"
          className="flex items-center gap-3"
          onClick={() => setOpen(false)}
        >
          {/* Logo: public/logo.png. El negro del PNG se funde con el fondo de la barra. */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/logo.png" alt="" className="h-9 w-auto mix-blend-screen" />
          <span className="font-display text-lg tracking-[0.18em] text-bone sm:text-xl">
            BG <span className="text-gold">BARBERÍA</span>
          </span>
        </a>

        <nav aria-label="Principal" className="hidden items-center gap-8 md:flex">
          {NAV.map((item) => (
            <a
              key={item.href}
              href={item.href}
              className="text-sm text-ash transition-colors hover:text-gold-soft"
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
          className="border-t border-white/5 bg-ink px-5 pb-6 pt-2 md:hidden"
        >
          <ul className="flex flex-col">
            {NAV.map((item) => (
              <li key={item.href}>
                <a
                  href={item.href}
                  onClick={() => setOpen(false)}
                  className="block border-b border-white/5 py-4 text-lg text-bone"
                >
                  {item.label}
                </a>
              </li>
            ))}
          </ul>
          <a
            href="#reservas"
            onClick={() => setOpen(false)}
            className={buttonClasses({ className: "mt-5 w-full" })}
          >
            Reservar turno
          </a>
          <a
            href={BUSINESS.whatsappUrl}
            target="_blank"
            rel="noopener noreferrer"
            className={buttonClasses({ variant: "outline", className: "mt-3 w-full" })}
          >
            Consultar por WhatsApp
          </a>
        </nav>
      )}
    </header>
  );
}