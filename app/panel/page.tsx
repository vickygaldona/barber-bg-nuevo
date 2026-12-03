import type { Metadata } from "next";
import { BarberPanel } from "@/components/panel/barber-panel";

export const metadata: Metadata = {
  title: "Panel de turnos | BG Barbería",
  // Página interna del barbero: que no aparezca en Google
  robots: { index: false, follow: false },
};

export default function PanelPage() {
  return <BarberPanel />;
}
