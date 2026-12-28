import { useState } from "react";

const PAGE_SIZE = 25;

/** Splits already filtered rows into pages for the admin tables. */
export function usePager<T>(rows: readonly T[]) {
  const [requested, setPage] = useState(1);
  const pages = Math.max(1, Math.ceil(rows.length / PAGE_SIZE));
  // Clamped, so narrowing a filter never leaves an empty page on screen.
  const page = Math.min(requested, pages);
  const start = (page - 1) * PAGE_SIZE;
  return {
    pageRows: rows.slice(start, start + PAGE_SIZE),
    pager: { page, pages, total: rows.length, start, setPage },
  };
}

export function Pager({
  page,
  pages,
  total,
  start,
  setPage,
}: ReturnType<typeof usePager>["pager"]) {
  if (pages <= 1) return null;
  const buttonClass =
    "rounded-lg border border-slate-700 px-3 py-1.5 font-medium text-slate-200 hover:bg-slate-800 disabled:opacity-40";
  return (
    <nav
      aria-label="Table pages"
      className="mt-3 flex flex-wrap items-center justify-between gap-3 text-xs text-slate-400"
    >
      <span>
        {start + 1}–{Math.min(start + PAGE_SIZE, total)} of {total}
      </span>
      <span className="flex items-center gap-2">
        <button
          type="button"
          onClick={() => setPage(page - 1)}
          disabled={page === 1}
          className={buttonClass}
        >
          Previous
        </button>
        Page {page} of {pages}
        <button
          type="button"
          onClick={() => setPage(page + 1)}
          disabled={page === pages}
          className={buttonClass}
        >
          Next
        </button>
      </span>
    </nav>
  );
}
