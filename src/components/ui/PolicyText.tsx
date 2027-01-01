import { Fragment, type ReactNode } from "react";

const EMAIL = /([\w.+-]+@[\w-]+(?:\.[\w-]+)+)/;
const ROW = /^- ([^:]{1,80}): (.+)$/;

/** Email addresses become links. Everything else stays plain text. */
function withLinks(text: string): ReactNode[] {
  return text.split(EMAIL).map((part, i) =>
    i % 2 ? (
      <a
        key={i}
        href={`mailto:${part}`}
        className="font-semibold break-words text-emerald-300 underline underline-offset-4 hover:text-white"
      >
        {part}
      </a>
    ) : (
      <Fragment key={i}>{part}</Fragment>
    ),
  );
}

/** The body of one Privacy Policy section; the format is in privacyPolicy.ts. */
export function PolicyText({ body }: { body: string }) {
  return body
    .split(/\n\s*\n/)
    .filter((block) => block.trim())
    .map((block, i) => {
      const lines = block.trim().split("\n");
      const rows = lines.map((line) => ROW.exec(line.trim()));
      return rows.every(Boolean) ? (
        <dl key={i} className="space-y-4">
          {rows.map((row, n) => (
            <div key={n} className="sm:grid sm:grid-cols-[11rem_1fr] sm:gap-5">
              <dt className="font-semibold text-emerald-200">{row![1]}</dt>
              <dd className="mt-1 min-w-0 break-words sm:mt-0">
                {withLinks(row![2]!)}
              </dd>
            </div>
          ))}
        </dl>
      ) : (
        <p key={i} className="break-words whitespace-pre-line">
          {withLinks(lines.join("\n"))}
        </p>
      );
    });
}
