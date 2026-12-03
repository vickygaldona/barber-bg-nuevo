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

/** Etiqueta chica arriba de cada título, escrita como un tag graffiti. */
export function TagLabel({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <p className={cn("font-tag inline-block -rotate-2 text-2xl text-brand-soft sm:text-3xl", className)}>
      {children}
    </p>
  );
}

/** Encabezado de sección: tag + título + chorreado. */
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
      <h2 id={id} className="mt-2 max-w-2xl font-display text-[2.6rem] text-bone sm:text-6xl">
        {title}
      </h2>
      <Drip className="mt-3" />
      {children}
    </div>
  );
}
