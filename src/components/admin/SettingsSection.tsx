import { AdminCard } from "@/components/admin/AdminShell";
import { CertificateManagementSection } from "@/components/admin/CertificateManagementSection";
import { CorrectionPhonesSection } from "@/components/admin/CorrectionPhonesSection";
import { EmailManagementSection } from "@/components/admin/EmailManagementSection";
import { HomepageFeatureSection } from "@/components/admin/HomepageFeatureSection";
import { PrivacyPolicySection } from "@/components/admin/PrivacyPolicySection";
import { SamplePptSection } from "@/components/admin/SamplePptSection";
import { TaskManagementSection } from "@/components/admin/TaskManagementSection";
import { Round2PaymentSection } from "@/components/admin/Round2PaymentSection";
import { WhatsAppLinksSection } from "@/components/admin/WhatsAppLinksSection";
import { LEAD_ROLE, VERIFIER_ROLE } from "@/lib/adminLabels";
import {
  FEE_PER_MEMBER,
  REGISTRATION_DEADLINE_LABEL,
  ROUND_2_FEE_PER_MEMBER,
  formatInr,
} from "@/lib/registration/data";

const TABS = [
  ["settings", "Event rules & access"],
  ["emails", "Emails"],
  ["certificates", "Certificates"],
  ["ppt", "Sample PPT"],
  ["tasks", "Tasks"],
  ["homepage", "Homepage feature"],
  ["corrections", "Payment corrections"],
  ["round2", "Round 2 payment"],
  ["whatsapp", "WhatsApp groups"],
  ["privacy", "Privacy Policy"],
] as const;
export type SettingsTab = (typeof TABS)[number][0];
export const SETTINGS_TABS = TABS.map(([id]) => id) as string[];

/** Admin-only tools that are not part of daily event operations. */
export function SettingsSection({
  tab,
  onTabChange,
}: {
  tab: SettingsTab;
  onTabChange: (tab: SettingsTab) => void;
}) {
  return (
    <div className="space-y-5">
      <div
        role="tablist"
        aria-label="Settings"
        className="flex flex-wrap gap-1.5"
      >
        {TABS.map(([id, label]) => (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={tab === id}
            onClick={() => onTabChange(id)}
            className={`rounded-lg px-3.5 py-2 text-sm font-medium ${tab === id ? "bg-[#0f3b2b] text-emerald-200" : "bg-slate-900/90 text-slate-300 hover:text-white"}`}
          >
            {label}
          </button>
        ))}
      </div>
      {tab === "settings" ? <EventRules /> : null}
      {tab === "emails" ? <EmailManagementSection /> : null}
      {tab === "certificates" ? <CertificateManagementSection /> : null}
      {tab === "ppt" ? <SamplePptSection /> : null}
      {tab === "tasks" ? <TaskManagementSection /> : null}
      {tab === "homepage" ? <HomepageFeatureSection /> : null}
      {tab === "corrections" ? <CorrectionPhonesSection /> : null}
      {tab === "round2" ? <Round2PaymentSection /> : null}
      {tab === "whatsapp" ? <WhatsAppLinksSection /> : null}
      {tab === "privacy" ? <PrivacyPolicySection /> : null}
    </div>
  );
}

const PERMISSIONS: [
  area: string,
  admin: string,
  lead: string,
  verifier: string,
][] = [
  [
    "Registrations and teams",
    "All teams",
    "Teams in assigned domains",
    "Only with their payment",
  ],
  ["Contact details", "Yes", "No", "Team Captain only"],
  ["Verify or request a correction", "Yes", "No", "Yes"],
  ["Reject a payment for good", "Yes, with a reason", "No", "No"],
  ["Change or reopen a decision", "Yes, with a reason", "No", "No"],
  ["Preview and send payment emails", "Yes", "No", "Yes"],
  ["Revenue totals", "Yes", "No", "No"],
  ["Record and evaluate PPTs", "All domains", "Assigned domains", "No"],
  ["Recommend teams for Round 2", "Yes", "Assigned domains", "No"],
  [
    "Hackathon Task Board tasks",
    "View, edit and delete",
    "Assigned domains",
    "No",
  ],
  ["Show or hide the home page buttons", "Yes", "No", "No"],
  ["Shortlist teams", "Yes", "No", "No"],
  ["Analytics", "Everything", "Assigned domains, no revenue", "No"],
  ["Technical operations", "View", "View", "No"],
  ["Audit log", "Everything", "No", "Own activity"],
  ["Reports and exports", "Yes", "No", "No"],
  ["Accounts and domain access", "Yes", "No", "No"],
  ["Certificates, settings and Privacy Policy", "Yes", "No", "No"],
  ["Round 2 payment settings", "Yes", "No", "No"],
  ["WhatsApp group links", "Yes", "No", "No"],
  ["Phone numbers for corrections", "Yes", "No", "No"],
];

function EventRules() {
  return (
    <>
      <AdminCard
        title="Event rules"
        subtitle="Fixed in the website and the server. They cannot be changed here."
      >
        <dl className="grid gap-4 text-sm sm:grid-cols-3">
          {[
            ["Registration deadline", REGISTRATION_DEADLINE_LABEL],
            ["Round 1 fee", `${formatInr(FEE_PER_MEMBER)} per Avenger`],
            ["Round 2 fee", `${formatInr(ROUND_2_FEE_PER_MEMBER)} per Avenger`],
          ].map(([label, value]) => (
            <div key={label}>
              <dt className="text-slate-400">{label}</dt>
              <dd className="mt-0.5 font-medium text-white">{value}</dd>
            </div>
          ))}
        </dl>
      </AdminCard>
      <AdminCard
        title="What each role can do"
        subtitle="Checked by the server on every request."
      >
        <div
          className="overflow-x-auto"
          tabIndex={0}
          role="region"
          aria-label="What each role can do"
        >
          <table className="w-full min-w-[48rem] text-left text-sm">
            <thead className="text-xs text-slate-400">
              <tr>
                <th className="py-2 pr-4 font-medium">Area</th>
                <th className="py-2 pr-4 font-medium">Admin</th>
                <th className="py-2 pr-4 font-medium">{LEAD_ROLE}</th>
                <th className="py-2 font-medium">{VERIFIER_ROLE}</th>
              </tr>
            </thead>
            <tbody>
              {PERMISSIONS.map(([area, ...roles]) => (
                <tr key={area} className="border-t border-slate-800">
                  <td className="py-2.5 pr-4 text-white">{area}</td>
                  {roles.map((text, i) => (
                    <td
                      key={i}
                      className={`py-2.5 pr-4 ${text === "No" ? "text-slate-500" : "text-slate-200"}`}
                    >
                      {text}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </AdminCard>
    </>
  );
}
