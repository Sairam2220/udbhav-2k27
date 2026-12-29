import type { ReactNode } from "react";
import { Wallet } from "lucide-react";
import { isSupabaseConfigured } from "@/lib/supabase";

/** Centered card of the Payment Verifier sign-in pages. */
export function AuthCard({
  title,
  children,
}: {
  title: string;
  children: ReactNode;
}) {
  return (
    <div className="admin-scope flex min-h-[100svh] items-center justify-center bg-slate-950 px-4 py-10">
      <div className="w-full max-w-md rounded-2xl border border-slate-800 bg-slate-900 p-7 shadow-2xl sm:p-8">
        <div className="mb-6 flex items-center gap-3">
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-emerald-500/15 text-emerald-300">
            <Wallet className="h-6 w-6" aria-hidden="true" />
          </span>
          <div>
            <p className="text-xs text-slate-400">UDBHAV 2K27</p>
            <h1 className="font-display text-xl font-semibold tracking-tight text-white">
              {title}
            </h1>
          </div>
        </div>
        {isSupabaseConfigured ? (
          children
        ) : (
          <p className="text-sm text-amber-200">
            Sign-in is not configured on this website yet.
          </p>
        )}
      </div>
    </div>
  );
}
