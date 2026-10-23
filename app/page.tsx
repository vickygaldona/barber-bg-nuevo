import fs from "node:fs";
import path from "node:path";
import { Header } from "@/components/site/header";
import { Hero } from "@/components/site/hero";
import { Services } from "@/components/site/services";
import { ProductScrub } from "@/components/site/product-scrub";
import { Attention } from "@/components/site/attention";
import { BookingSection } from "@/components/site/booking-section";
import { CallToAction } from "@/components/site/cta";
import { Footer } from "@/components/site/footer";
import { HERO_IMAGE_PATH } from "@/lib/config";
import { CLIPPER_SEQUENCE, TRIMMER_SEQUENCE } from "@/lib/sequences";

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
        <ProductScrub seq={CLIPPER_SEQUENCE} />
        <Hero imageSrc={resolveHeroImage()} />
        <Services />
        <ProductScrub seq={TRIMMER_SEQUENCE} />
        <Attention />
        <BookingSection />
        <CallToAction />
      </main>
      <Footer />
    </>
  );
}