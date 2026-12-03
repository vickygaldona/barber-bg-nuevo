import { useId } from "react";
import { cn } from "@/lib/utils";

/**
 * Trazo de aerosol con chorreados, en el degradado cobalto -> violeta de la máquina.
 * Decorativo: va con aria-hidden.
 */
export function Drip({ className }: { className?: string }) {
  const id = useId();
  return (
    <svg
      viewBox="0 0 240 36"
      aria-hidden
      focusable="false"
      className={cn("block h-6 w-40", className)}
      preserveAspectRatio="none"
    >
      <defs>
        <linearGradient id={id} x1="0" x2="1" y1="0" y2="0">
          <stop offset="0" stopColor="var(--color-brand)" />
          <stop offset="0.6" stopColor="#5a4bf0" />
          <stop offset="1" stopColor="var(--color-violet)" />
        </linearGradient>
      </defs>
      <path
        fill={`url(#${id})`}
        d="M3 7C40 2 92 3 140 5s70 3 96-1l1 8c-11 1-22 0-30 1v9a3 3 0 0 1-6 0v-8c-28 1-58-1-80 1v17a3.5 3.5 0 0 1-7 0V16c-21 1-40-1-58 0v6a3 3 0 0 1-6 0v-6C34 16 16 15 3 14Z"
      />
    </svg>
  );
}

/** Etiqueta chica arriba de cada título (estilo cinta de "aviso"). */
export function TagLabel({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <p
      className={cn(
        "inline-block -rotate-2 bg-brand px-3 py-1 font-display text-sm tracking-[0.18em] text-white shadow-[3px_3px_0_var(--color-violet)]",
        className,
      )}
    >
      {children}
    </p>
  );
}

/** Encabezado de sección: etiqueta + título en letra graffiti + chorreado. */
export function SectionHeading({
  tag,
  title,
  id,
  className,
  children,
}: {
  tag: string;
  title: React.ReactNode;
  id?: string;
  className?: string;
  children?: React.ReactNode;
}) {
  return (
    <div className={className}>
      <TagLabel>{tag}</TagLabel>
      <h2 id={id} className="graffiti-title mt-4 max-w-2xl text-[2.9rem] sm:text-7xl">
        {title}
      </h2>
      <Drip className="mt-4" />
      {children}
    </div>
  );
}

/** Salpicaduras de aerosol (decorativas). Posiciones fijas: se ve igual en el servidor y en el cliente. */
const DOTS: [number, number, number][] = [
  [20, 30, 9], [42, 18, 4], [55, 40, 6], [30, 55, 3], [70, 25, 3], [12, 62, 5],
  [64, 60, 2.5], [82, 44, 4], [48, 72, 3.5], [90, 70, 2], [26, 84, 2.5], [76, 86, 3],
];

export function Splatter({ className, color = "var(--color-brand)" }: { className?: string; color?: string }) {
  return (
    <svg viewBox="0 0 100 100" aria-hidden focusable="false" className={cn("pointer-events-none absolute", className)}>
      {DOTS.map(([x, y, r], i) => (
        <circle key={i} cx={x} cy={y} r={r} fill={color} />
      ))}
    </svg>
  );
}
