import { Header } from "@/components/site/header";
import { HeroScrub } from "@/components/site/hero-scrub";
import { Services } from "@/components/site/services";
import { Attention } from "@/components/site/attention";
import { BookingSection } from "@/components/site/booking-section";
import { CallToAction } from "@/components/site/cta";
import { Footer } from "@/components/site/footer";
import { MobileBookBar } from "@/components/site/mobile-book-bar";
import { CLIPPER_SEQUENCE } from "@/lib/sequences";

export default function Home() {
  return (
    <>
      <Header />
      <main>
        <HeroScrub seq={CLIPPER_SEQUENCE} />
        <Services />
        <Attention />
        <BookingSection />
        <CallToAction />
      </main>
      <Footer />
      <MobileBookBar />
    </>
  );
}