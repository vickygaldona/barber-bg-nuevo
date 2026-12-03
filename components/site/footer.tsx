import { MapPin, MessageCircle, Clock } from "lucide-react";
import { BUSINESS, SCHEDULE_LABELS } from "@/lib/config";

export function Footer() {
  return (
    <footer id="contacto" className="border-t border-line bg-coal">
      <div className="mx-auto grid w-full max-w-6xl gap-10 px-5 py-14 sm:grid-cols-2 md:grid-cols-3 md:py-16">
        <div>
          <div className="flex items-center gap-3">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/logo-bg-sm.png" alt="" width={64} height={66} loading="lazy" className="h-16 w-auto mix-blend-screen" />
            <p className="flex items-baseline gap-2">
              <span className="font-tag neon text-4xl text-bone">BG</span>
              <span className="font-display text-xl tracking-[0.2em] text-brand-soft">Barbería</span>
            </p>
          </div>
          <p className="font-tag mt-4 -rotate-1 text-2xl text-violet-soft">{BUSINESS.tagline}</p>
        </div>

        <div>
          <h2 className="flex items-center gap-2 text-xs uppercase tracking-[0.28em] text-brand-soft">
            <MapPin className="size-4" aria-hidden /> Dirección
          </h2>
          <p className="mt-4 text-sm text-bone">{BUSINESS.address}</p>
          <a
            href={BUSINESS.mapsUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="mt-2 inline-block text-sm text-brand-soft underline-offset-4 hover:underline"
          >
            Ver en Google Maps<span className="sr-only"> (se abre en una pestaña nueva)</span>
          </a>
          <h2 className="mt-8 flex items-center gap-2 text-xs uppercase tracking-[0.28em] text-brand-soft">
            <MessageCircle className="size-4" aria-hidden /> WhatsApp
          </h2>
          <a
            href={BUSINESS.whatsappUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="mt-4 inline-block text-sm text-bone underline-offset-4 hover:text-brand-soft hover:underline"
          >
            {BUSINESS.whatsappDisplay}
            <span className="sr-only"> (se abre en una pestaña nueva)</span>
          </a>
        </div>

        <div>
          <h2 className="flex items-center gap-2 text-xs uppercase tracking-[0.28em] text-brand-soft">
            <Clock className="size-4" aria-hidden /> Horarios
          </h2>
          <ul className="mt-4 space-y-2 text-sm text-ash">
            {SCHEDULE_LABELS.map((row) => (
              <li key={row.days}>
                <span className="text-bone">{row.days}:</span> {row.hours}
              </li>
            ))}
          </ul>
        </div>
      </div>
      <div className="border-t border-line px-5 pb-[calc(6rem+env(safe-area-inset-bottom))] pt-6 text-center text-xs text-ash md:pb-6">
        © BG Barbería · San Rafael, Mendoza, Argentina
      </div>
    </footer>
  );
}
