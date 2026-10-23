/**
 * Utilidades para secuencias de fotogramas en /public.
 *
 * Convención de nombres (índice visible empieza en 1, con ceros a la izquierda):
 *   /public/images/clipper-frames/frame-0001.webp
 *   /public/images/clipper-frames/frame-0002.webp
 *   ...
 */

export type FrameSource = {
  /** Ruta pública, sin barra final. Ej: "/images/clipper-frames" */
  folder: string;
  /** Cantidad total de fotogramas disponibles. */
  count: number;
  ext?: "webp" | "jpg" | "png";
  prefix?: string;
  /** Cantidad de dígitos del número. 4 => 0001 */
  pad?: number;
};

/** `index` es base 0 (0 => frame-0001). */
export function buildFrameUrl(source: FrameSource, index: number): string {
  const { folder, ext = "webp", prefix = "frame-", pad = 4 } = source;
  return `${folder}/${prefix}${String(index + 1).padStart(pad, "0")}.${ext}`;
}

/**
 * Orden de carga progresivo: primero fotogramas clave (cada 8), luego cada 4,
 * cada 2 y finalmente todos. Así el scrub ya es usable con pocas imágenes y
 * se va afinando. `stride` > 1 omite los pasos más finos (móviles).
 */
export function buildLoadOrder(count: number, stride: number): number[] {
  const seen = new Set<number>();
  const order: number[] = [];
  const push = (i: number) => {
    if (i >= 0 && i < count && !seen.has(i)) {
      seen.add(i);
      order.push(i);
    }
  };
  push(0);
  push(count - 1);
  for (const step of [8, 4, 2, 1]) {
    if (step < stride) continue;
    for (let i = 0; i < count; i += step) push(i);
  }
  return order;
}