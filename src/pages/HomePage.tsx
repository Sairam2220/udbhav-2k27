import { HeroSection } from "@/components/sections/HeroSection";
import {
  EventHighlights,
  HomeJourney,
} from "@/components/sections/EventHighlights";
import { HomeDomainsShowcase } from "@/components/sections/HomeDomainsShowcase";
import { HomeGallery } from "@/components/sections/HomeGallery";
import { HomeCta } from "@/components/sections/HomeCta";

/**
 * Homepage layout:
 * Navbar, the fixed left-side Register Now tab and Footer live in RootLayout.
 * HeroSection → EventHighlights → HomeJourney → HomeDomainsShowcase →
 * HomeGallery → HomeCta.
 */
export function HomePage() {
  return (
    <>
      <HeroSection />
      <EventHighlights />
      <HomeJourney />
      <HomeDomainsShowcase />
      <HomeGallery />
      <HomeCta />
    </>
  );
}
