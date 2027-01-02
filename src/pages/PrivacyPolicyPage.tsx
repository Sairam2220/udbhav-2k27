import { useEffect, useState } from "react";
import { ROUTES } from "@/constants/routes";
import { DEFAULT_POLICY, DEFAULT_POLICY_DATE } from "@/data/privacyPolicy";
import { Breadcrumbs } from "@/components/ui/Breadcrumbs";
import { PolicyText } from "@/components/ui/PolicyText";
import { publicContentApi, type PublishedPolicy } from "@/lib/adminApi";

/** Public and read-only. Admins edit the text in the Admin Panel, Settings. */
export function PrivacyPolicyPage() {
  const [policy, setPolicy] = useState<PublishedPolicy | "loading" | "failed">(
    "loading",
  );

  useEffect(() => {
    let active = true;
    void publicContentApi.privacyPolicy().then((res) => {
      if (active) setPolicy(res.ok ? res.data : "failed");
    });
    return () => {
      active = false;
    };
  }, []);

  const published = typeof policy === "object" && policy.sections;
  const sections = published || DEFAULT_POLICY;
  const date = new Date(
    (published && policy.updatedAt) || DEFAULT_POLICY_DATE,
  ).toLocaleDateString("en-IN", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "Asia/Kolkata",
  });

  return (
    <section className="flex-1 pt-14 pb-20 sm:pt-20 sm:pb-28">
      <div className="mx-auto w-full max-w-4xl px-5 sm:px-8">
        <Breadcrumbs
          items={[
            { label: "Home", to: ROUTES.HOME },
            { label: "Privacy Policy" },
          ]}
        />
        <h1 className="font-display text-4xl font-bold tracking-tight text-white sm:text-5xl">
          Privacy Policy
        </h1>
        {policy === "loading" ? (
          <p role="status" className="mt-3 text-sm text-sage-bright/90">
            Loading…
          </p>
        ) : (
          <>
            <p className="mt-3 text-sm text-sage-bright/90">
              Last updated: {date}
            </p>
            {policy === "failed" ? (
              <p
                role="status"
                className="mt-4 rounded-xl border border-amber-300/40 bg-[#1f1a06]/90 px-4 py-3 text-sm text-amber-100"
              >
                The latest version could not be loaded, so this is our original
                text. Please reload the page to check for changes.
              </p>
            ) : null}
            <div className="mt-8 divide-y divide-emerald-300/20 rounded-2xl border border-emerald-300/30 bg-[#06251b]/92 px-5 shadow-[0_24px_60px_-30px_rgba(0,0,0,0.8)] sm:mt-10 sm:px-9">
              {sections.map((section, i) => (
                <section key={i} className="py-7 sm:py-8">
                  <h2 className="font-display text-xl font-semibold break-words text-white sm:text-2xl">
                    {section.title}
                  </h2>
                  <div className="mt-3 space-y-4 text-[15px] leading-relaxed text-sage-bright/90">
                    <PolicyText body={section.body} />
                  </div>
                </section>
              ))}
            </div>
          </>
        )}
      </div>
    </section>
  );
}
