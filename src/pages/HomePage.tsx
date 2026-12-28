import { HeroSection } from "@/components/sections/HeroSection";
import { HomeJourney } from "@/components/sections/HomeJourney";
import { ImportantDates } from "@/components/sections/ImportantDates";
import { HomeCta } from "@/components/sections/HomeCta";
import { EventHighlights } from "@/components/sections/EventHighlights";
import { HomeDomainsShowcase } from "@/components/sections/HomeDomainsShowcase";
import { HomeGallery } from "@/components/sections/HomeGallery";

/**
 * Homepage layout. Navbar, the Register Now edge tab and Footer live in
 * RootLayout, so the gallery is second-last and the footer last on the page.
 */
export function HomePage() {
  return (
    <>
      <HeroSection />
      <HomeJourney />
      <ImportantDates />
      <HomeCta />
      <EventHighlights />
      <HomeDomainsShowcase />
      <HomeGallery />
    </>
  );
}
