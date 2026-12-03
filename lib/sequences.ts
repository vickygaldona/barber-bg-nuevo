import type { FrameSource } from "@/lib/frames";

export type ScrubStep = { label: string; title: string; text: string };

export type ScrubSequence = {
  id: string;
  eyebrow: string;
  title: string;
  /** Alto total de la sección en svh. Scroll útil = heightVh - 100. */
  heightVh: number;
  /** Fotogramas para pantallas anchas. */
  source: FrameSource;
  /** Fotogramas más livianos para celulares (< 768 px). Si falta, se usa `source`. */
  mobileSource?: FrameSource;
  steps: ScrubStep[];
};

/**
 * IMPORTANTE: `count` debe coincidir con la cantidad real de archivos que
 * coloques en /public. Ajustalo cuando tengas los fotogramas definitivos.
 */
export const CLIPPER_SEQUENCE: ScrubSequence = {
  id: "maquina",
  eyebrow: "Nuestras herramientas",
  title: "Máquina profesional de corte",
  heightVh: 420,
  source: { folder: "/images/clipper-frames", count: 120, ext: "webp" },
  mobileSource: { folder: "/images/clipper-frames-m", count: 80, ext: "webp" },
  steps: [
    { label: "Cuchillas", title: "Acero afilado al detalle", text: "Cuchillas de precisión que cortan limpio y sin tirones, en cada pasada." },
    { label: "Motor", title: "Potencia constante", text: "Un motor de alto torque que mantiene el ritmo incluso en cabello grueso." },
    { label: "Batería", title: "Autonomía de jornada", text: "Energía para toda la jornada, con rendimiento estable de principio a fin." },
    { label: "Precisión", title: "Cada milímetro cuenta", text: "Todo el conjunto trabaja junto para degradados prolijos y bordes definidos." },
  ],
};

export const TRIMMER_SEQUENCE: ScrubSequence = {
  id: "patillera",
  eyebrow: "Acabado y perfilado",
  title: "Patillera profesional",
  heightVh: 400,
  source: { folder: "/images/trimmer-frames", count: 150, ext: "webp" },
  steps: [
    { label: "Cuchillas", title: "Filo de contorno", text: "Cuchilla fina para líneas nítidas en patillas, nuca y barba." },
    { label: "Precisión", title: "Corte al ras, sin irritar", text: "Dientes pulidos que deslizan suave y dejan el borde exacto." },
    { label: "Componentes", title: "Compacta por dentro", text: "Motor, batería y carcasa pensados para trabajar cómodo en zonas difíciles." },
  ],
};