import { MapPin, MessageCircle, Clock } from "lucide-react";
import { BUSINESS, SCHEDULE_LABELS } from "@/lib/config";

export function Footer() {
  return (
    <footer id="contacto" className="border-t border-line bg-coal">
      <div className="mx-auto grid w-full max-w-6xl gap-10 px-5 py-16 md:grid-cols-3">
        <div>
          <p className="font-display text-2xl tracking-[0.18em] text-bone">
            BG <span className="text-gold">BARBERÍA</span>
          </p>
          <p className="mt-3 text-sm text-ash">{BUSINESS.tagline}.</p>
        </div>

        <div>
          <h2 className="flex items-center gap-2 text-xs uppercase tracking-[0.28em] text-gold-soft">
            <MapPin className="size-4" aria-hidden /> Dirección
          </h2>
          <p className="mt-4 text-sm text-bone">{BUSINESS.address}</p>
          <a
            href={BUSINESS.mapsUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="mt-2 inline-block text-sm text-gold-soft underline-offset-4 hover:underline"
          >
            Ver en Google Maps<span className="sr-only"> (se abre en una pestaña nueva)</span>
          </a>
          <h2 className="mt-8 flex items-center gap-2 text-xs uppercase tracking-[0.28em] text-gold-soft">
            <MessageCircle className="size-4" aria-hidden /> WhatsApp
          </h2>
          <a
            href={BUSINESS.whatsappUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="mt-4 inline-block text-sm text-bone underline-offset-4 hover:text-gold-soft hover:underline"
          >
            {BUSINESS.whatsappDisplay}
            <span className="sr-only"> (se abre en una pestaña nueva)</span>
          </a>
        </div>

        <div>
          <h2 className="flex items-center gap-2 text-xs uppercase tracking-[0.28em] text-gold-soft">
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
      <div className="border-t border-line px-5 py-6 text-center text-xs text-ash">
        © BG Barbería · San Rafael, Mendoza, Argentina
      </div>
    </footer>
  );
}
