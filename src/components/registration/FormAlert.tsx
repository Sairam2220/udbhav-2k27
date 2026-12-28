import type { ReactNode } from "react";

export function FormAlert({ children }: { children: ReactNode }) {
  return (
    <p
      role="alert"
      className="mb-5 rounded-xl border border-rose-400/40 bg-rose-500/12 px-4 py-3 text-sm font-medium text-rose-100"
    >
      {children}
    </p>
  );
}
