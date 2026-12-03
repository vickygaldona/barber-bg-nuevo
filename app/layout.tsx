import type { Metadata, Viewport } from "next";
import "@fontsource-variable/inter";
import "@fontsource-variable/archivo/wdth.css";
import "@fontsource/sedgwick-ave-display";
import "./globals.css";

export const metadata: Metadata = {
  title: "BG Barbería | Barbería en San Rafael, Mendoza",
  description:
    "BG Barbería en San Rafael, Mendoza. Corte y perfilado de cejas en el local (Paraguay 97) o a domicilio. Reservá tu turno por WhatsApp.",
  openGraph: {
    title: "BG Barbería | San Rafael, Mendoza",
    description: "Tu estilo, nuestra precisión. Reservá tu turno en el local o a domicilio.",
    locale: "es_AR",
    type: "website",
  },
  icons: { apple: "/apple-icon.png" },
};

export const viewport: Viewport = {
  themeColor: "#0a0a0b",
  // Permite usar env(safe-area-inset-*) para que la barra inferior no quede bajo el gesto de inicio del iPhone
  viewportFit: "cover",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="es-AR" className="h-full antialiased">
      <body className="min-h-full flex flex-col">{children}</body>
    </html>
  );
}
