import { KnowYourStatus } from "@/components/sections/KnowYourStatus";
import { Breadcrumbs } from "@/components/ui/Breadcrumbs";
import { siteConfig } from "@/config/site";
import { ROUTES } from "@/constants/routes";

/** Know Your Payment Status. Always open: it depends on no admin setting. */
export function PaymentStatusPage() {
  return (
    <div className="mx-auto w-full max-w-3xl flex-1 px-5 pt-14 pb-20 sm:px-8 sm:pt-20">
      <Breadcrumbs
        items={[
          { label: "Home", to: ROUTES.HOME },
          { label: "Know Your Payment Status" },
        ]}
      />
      <h1 className="font-display text-3xl leading-[1.08] font-bold tracking-[-0.02em] text-white sm:text-5xl">
        Know Your Payment Status
      </h1>
      <p className="mt-3 max-w-2xl text-base leading-relaxed text-sage-bright/90">
        Enter your Team ID to see your Round 1 payment status.
      </p>
      <div className="register-glass mt-7 rounded-3xl p-5 sm:p-8">
        <KnowYourStatus />
      </div>
      <p className="mt-6 text-sm text-sage-bright/90">
        Need help? Write to{" "}
        <a
          href={`mailto:${siteConfig.contact.email}`}
          className="font-medium text-emerald-300 underline underline-offset-4"
        >
          {siteConfig.contact.email}
        </a>
        .
      </p>
    </div>
  );
}
