import { useCallback, useEffect, useState } from "react";
import type { User } from "@supabase/supabase-js";
import { isSupabaseConfigured, supabase } from "@/lib/supabase";

export interface CoordinatorAuthState {
  user: User | null;
  /** True for an ACTIVE Lab Lead / Tech Lead (lab_tech_leads table). */
  isCoordinator: boolean;
  /** True when the signed-in user is an admin. One account can have both roles. */
  isAdmin: boolean;
  fullName: string | null;
  loading: boolean;
}

/**
 * Lab Lead / Tech Lead authentication via Supabase Auth: a user listed in
 * `lab_tech_leads` with is_active = true. Accounts are created only by admins
 * (no public sign-up). Being an admin does not make someone a lead.
 */
export function useCoordinatorAuth() {
  const [state, setState] = useState<CoordinatorAuthState>({
    user: null,
    isCoordinator: false,
    isAdmin: false,
    fullName: null,
    loading: true,
  });

  useEffect(() => {
    if (!isSupabaseConfigured || !supabase) {
      setState({
        user: null,
        isCoordinator: false,
        isAdmin: false,
        fullName: null,
        loading: false,
      });
      return;
    }
    let active = true;

    async function resolve(user: User | null) {
      if (!user || !supabase) {
        if (active) {
          setState({
            user: null,
            isCoordinator: false,
            isAdmin: false,
            fullName: null,
            loading: false,
          });
        }
        return;
      }
      const [coordRes, adminRes] = await Promise.all([
        supabase
          .from("lab_tech_leads")
          .select("id, full_name, is_active")
          .eq("user_id", user.id)
          .maybeSingle(),
        supabase
          .from("admin_users")
          .select("user_id")
          .eq("user_id", user.id)
          .maybeSingle(),
      ]);
      if (!active) return;
      setState({
        user,
        isCoordinator: !coordRes.error && Boolean(coordRes.data?.is_active),
        isAdmin: !adminRes.error && Boolean(adminRes.data),
        fullName: coordRes.data?.full_name ?? null,
        loading: false,
      });
    }

    supabase.auth.getSession().then(({ data }) => {
      resolve(data.session?.user ?? null);
    });
    const { data: sub } = supabase.auth.onAuthStateChange((_event, session) => {
      resolve(session?.user ?? null);
    });
    return () => {
      active = false;
      sub.subscription.unsubscribe();
    };
  }, []);

  const signIn = useCallback(async (email: string, password: string) => {
    if (!isSupabaseConfigured || !supabase) {
      return { error: "Sign-in is not configured." };
    }
    const { error } = await supabase.auth.signInWithPassword({
      email: email.trim(),
      password,
    });
    return { error: error ? error.message : null };
  }, []);

  const signOut = useCallback(async () => {
    // This device only: the default also ends the sign-ins on other devices.
    if (supabase) await supabase.auth.signOut({ scope: "local" });
  }, []);

  return { ...state, signIn, signOut };
}
