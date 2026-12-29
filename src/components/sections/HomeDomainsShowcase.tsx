import { ROUTES } from "@/constants/routes";
import { ActionLink } from "@/components/ui/ActionLink";
import { DomainCards } from "@/components/ui/DomainCards";
import { SectionHeading } from "@/components/ui/SectionHeading";
import { useReveal } from "@/hooks/useReveal";

/**
 * Homepage entry to the five domains — image-backed cards that
 * link directly into each domain's problem statement page.
 */
export function HomeDomainsShowcase() {
  const { ref, isVisible } = useReveal<HTMLElement>(0.05);

  return (
    <section
      ref={ref}
      id="home-domains"
      className="surface-mist relative overflow-hidden py-16 sm:py-24"
    >
      <div
        className={`reveal relative mx-auto max-w-7xl px-5 sm:px-8 lg:px-10 ${
          isVisible ? "is-visible" : ""
        }`}
      >
        <SectionHeading
          title="Problem Statements"
          description="Choose one of five domains to see its problem statements."
          action={
            <ActionLink
              to={ROUTES.DOMAINS}
              label="View All Problem Statements"
              variant="inline"
            />
          }
        />

        <DomainCards className="mt-10" />
      </div>
    </section>
  );
}
