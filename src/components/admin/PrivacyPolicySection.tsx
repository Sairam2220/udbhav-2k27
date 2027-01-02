import { useEffect, useState } from "react";
import { ArrowDown, ArrowUp, ExternalLink, Plus, Trash2 } from "lucide-react";
import { ROUTES } from "@/constants/routes";
import { DEFAULT_POLICY, type PolicySection } from "@/data/privacyPolicy";
import {
  AdminCard,
  Alert,
  ConfirmDialog,
  EmptyState,
  adminInputClass,
  adminLabelClass,
  primaryButtonClass,
  secondaryButtonClass,
} from "@/components/admin/AdminShell";
import { useLoad } from "@/hooks/useLoad";
import { adminApi, formatDateTime, publicContentApi } from "@/lib/adminApi";

type Draft = PolicySection & { key: number };
let nextKey = 0;
const toDraft = (sections: readonly PolicySection[]): Draft[] =>
  sections.map(({ title, body }) => ({ title, body, key: nextKey++ }));
const plain = (draft: readonly Draft[]) =>
  draft.map(({ title, body }) => ({ title, body }));

/** Edit the public Privacy Policy. The server allows only admins to publish. */
export function PrivacyPolicySection() {
  const { data, error, loading, reload } = useLoad(
    publicContentApi.privacyPolicy,
  );
  const [draft, setDraft] = useState<Draft[]>([]);
  const [asking, setAsking] = useState(false);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<
    { tone: "error" | "success"; text: string } | undefined
  >();

  useEffect(() => {
    if (data) setDraft(toDraft(data.sections ?? DEFAULT_POLICY));
  }, [data]);

  if (!data)
    return loading ? (
      <EmptyState>Loading the Privacy Policy…</EmptyState>
    ) : (
      <Alert tone="error">{error}</Alert>
    );

  const changed =
    JSON.stringify(plain(draft)) !==
    JSON.stringify(data.sections ?? DEFAULT_POLICY);
  const incomplete = draft.some((s) => !s.title.trim() || !s.body.trim());

  const edit = (key: number, changes: Partial<PolicySection>) => {
    setResult(undefined);
    setDraft((all) =>
      all.map((s) => (s.key === key ? { ...s, ...changes } : s)),
    );
  };
  const move = (index: number, by: -1 | 1) =>
    setDraft((all) => {
      const next = [...all];
      [next[index], next[index + by]] = [next[index + by]!, next[index]!];
      return next;
    });
  const publish = async () => {
    setBusy(true);
    const res = await adminApi.publishPrivacyPolicy(data.version, plain(draft));
    setBusy(false);
    setAsking(false);
    setResult(
      res.ok
        ? { tone: "success", text: "Published. Visitors see it now." }
        : { tone: "error", text: res.errors[0] ?? "Could not publish." },
    );
    if (res.ok) await reload();
  };

  return (
    <div className="space-y-5">
      <AdminCard
        title="Privacy Policy"
        subtitle={
          data.updatedAt
            ? `Version ${data.version}, published ${formatDateTime(data.updatedAt)}.`
            : "The original text is online. Nothing has been published here yet."
        }
        actions={
          <a
            href={ROUTES.PRIVACY_POLICY}
            target="_blank"
            rel="noopener noreferrer"
            className={secondaryButtonClass}
          >
            <ExternalLink className="h-4 w-4" aria-hidden="true" />
            View public page
          </a>
        }
      >
        <p className="text-sm leading-relaxed text-slate-300">
          Leave an empty line to start a new paragraph. Write a list row as{" "}
          <code className="text-emerald-200">- Name: text</code>. Email
          addresses become links. Describe only what you really do; every
          published version is kept.
        </p>
      </AdminCard>

      {draft.map((section, i) => (
        <AdminCard key={section.key}>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-sm font-semibold text-slate-300">
              Section {i + 1}
            </p>
            <div className="flex gap-2">
              <button
                type="button"
                aria-label={`Move section ${i + 1} up`}
                disabled={i === 0}
                onClick={() => move(i, -1)}
                className={secondaryButtonClass}
              >
                <ArrowUp className="h-4 w-4" aria-hidden="true" />
              </button>
              <button
                type="button"
                aria-label={`Move section ${i + 1} down`}
                disabled={i === draft.length - 1}
                onClick={() => move(i, 1)}
                className={secondaryButtonClass}
              >
                <ArrowDown className="h-4 w-4" aria-hidden="true" />
              </button>
              <button
                type="button"
                aria-label={`Remove section ${i + 1}`}
                disabled={draft.length === 1}
                onClick={() =>
                  setDraft((all) => all.filter((s) => s.key !== section.key))
                }
                className={secondaryButtonClass}
              >
                <Trash2 className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          </div>
          <label className="mt-3 block">
            <span className={adminLabelClass}>Heading</span>
            <input
              value={section.title}
              maxLength={120}
              onChange={(e) => edit(section.key, { title: e.target.value })}
              className={adminInputClass}
            />
          </label>
          <label className="mt-3 block">
            <span className={adminLabelClass}>Text</span>
            <textarea
              value={section.body}
              maxLength={5000}
              rows={Math.min(14, 4 + Math.ceil(section.body.length / 90))}
              onChange={(e) => edit(section.key, { body: e.target.value })}
              className={`${adminInputClass} leading-relaxed`}
            />
          </label>
        </AdminCard>
      ))}

      {result ? <Alert tone={result.tone}>{result.text}</Alert> : null}
      {error ? <Alert tone="error">{error}</Alert> : null}
      {incomplete ? (
        <Alert tone="info">Every section needs a heading and a text.</Alert>
      ) : null}
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          disabled={!changed || incomplete || busy}
          onClick={() => setAsking(true)}
          className={primaryButtonClass}
        >
          Publish changes
        </button>
        <button
          type="button"
          onClick={() =>
            setDraft((all) => [...all, ...toDraft([{ title: "", body: "" }])])
          }
          className={secondaryButtonClass}
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          Add section
        </button>
        <button
          type="button"
          disabled={loading || busy}
          onClick={() => {
            setResult(undefined);
            void reload();
          }}
          className={secondaryButtonClass}
        >
          Discard and reload
        </button>
        <button
          type="button"
          onClick={() => setDraft(toDraft(DEFAULT_POLICY))}
          className={secondaryButtonClass}
        >
          Load original text
        </button>
      </div>

      <ConfirmDialog
        open={asking}
        tone="primary"
        title="Publish this Privacy Policy?"
        message="Everyone who opens the public page will see the new text and today’s date."
        confirmLabel="Publish"
        busy={busy}
        onConfirm={() => void publish()}
        onCancel={() => setAsking(false)}
      />
    </div>
  );
}
