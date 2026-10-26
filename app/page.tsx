import fs from "node:fs";
import path from "node:path";
import { Header } from "@/components/site/header";
import { HeroScrub } from "@/components/site/hero-scrub";
import { Hero } from "@/components/site/hero";
import { Services } from "@/components/site/services";
import { Attention } from "@/components/site/attention";
import { BookingSection } from "@/components/site/booking-section";
import { CallToAction } from "@/components/site/cta";
import { Footer } from "@/components/site/footer";
import { HERO_IMAGE_PATH } from "@/lib/config";
import { CLIPPER_SEQUENCE } from "@/lib/sequences";

/** Usa la foto del hero solo si el archivo existe en /public (ver CONFIGURAR.md). */
function resolveHeroImage(): string | null {
  const file = path.join(process.cwd(), "public", HERO_IMAGE_PATH);
  return fs.existsSync(file) ? HERO_IMAGE_PATH : null;
}

export default function Home() {
  return (
    <>
      <Header />
      <main>
        <HeroScrub seq={CLIPPER_SEQUENCE} titleTop="BG" titleBottom="BARBERÍA" />
        <Hero imageSrc={resolveHeroImage()} />
        <Services />
        <Attention />
        <BookingSection />
        <CallToAction />
      </main>
      <Footer />
    </>
  );
}